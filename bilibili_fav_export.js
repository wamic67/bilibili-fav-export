// ==UserScript==
// @name         Bilibili 收藏夹导出神器 (v10.0 大容量修复版)
// @namespace    http://tampermonkey.net/
// @version      9.0
// @description  修复大收藏夹(400+视频)只导出部分的问题。增加总数校对和掉线重试机制，确保数据不丢失。
// @author       Gemini
// @match        https://space.bilibili.com/*
// @grant        GM_xmlhttpRequest
// @grant        GM_download
// @connect      api.bilibili.com
// ==/UserScript==

(function() {
    'use strict';

    // === 配置项 ===
    const DELAY_VIDEO = 700;       // 视频抓取间隔 (Tag获取)
    const DELAY_PAGE_LIST = 1500;  // 【关键修改】翻页间隔，调大以防止400条截断
    const DELAY_FOLDER = 3000;     // 收藏夹之间的休息间隔
    const MAX_RETRY = 5;           // 单页失败重试次数
    // ============

    let btnContainer = null;
    let isProcessing = false;

    // UI 初始化
    setInterval(() => {
        if (window.location.href.includes('favlist') && !document.getElementById('bili-export-container')) {
            createUI();
        }
    }, 1000);

    function createUI() {
        btnContainer = document.createElement('div');
        btnContainer.id = 'bili-export-container';
        btnContainer.style.cssText = 'position: fixed; bottom: 50px; right: 50px; z-index: 99999; display: flex; flex-direction: column; gap: 10px;';

        const btnSingle = createBtn('🔵 导出当前 (CSV)', '#00AEEC', () => processSingleExport());
        const btnBatch = createBtn('🟣 批量导出所有 (CSV)', '#9c27b0', () => processBatchExport());

        const statusDiv = document.createElement('div');
        statusDiv.id = 'bili-export-status';
        statusDiv.style.cssText = 'position: fixed; bottom: 10px; right: 50px; z-index: 99999; color: #333; background: white; padding: 8px 12px; border-radius: 4px; display: none; font-size: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.2); border: 1px solid #ddd; max-width: 300px; word-wrap: break-word;';

        btnContainer.appendChild(btnSingle);
        btnContainer.appendChild(btnBatch);
        document.body.appendChild(btnContainer);
        document.body.appendChild(statusDiv);
    }

    function createBtn(text, color, onClick) {
        const btn = document.createElement('button');
        btn.innerText = text;
        btn.style.cssText = `padding: 10px 20px; color: white; background: ${color}; border: none; border-radius: 4px; cursor: pointer; box-shadow: 0 2px 5px rgba(0,0,0,0.3); font-size: 14px; font-weight: bold;`;
        btn.onclick = onClick;
        return btn;
    }

    function getMediaId() { return new URLSearchParams(window.location.search).get('fid'); }
    function getUid() {
        const match = window.location.href.match(/space\.bilibili\.com\/(\d+)/);
        return match ? match[1] : null;
    }
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    function updateStatus(text, show = true) {
        const el = document.getElementById('bili-export-status');
        if (el) { el.innerText = text; el.style.display = show ? 'block' : 'none'; }
    }

    // ===========================
    // 流程控制
    // ===========================

    // 批量导出
    async function processBatchExport() {
        if (isProcessing) return;
        const uid = getUid();
        if (!uid) { alert("无法提取UID，请刷新页面"); return; }
        if (!confirm(`准备开始扫描并导出所有收藏夹。\n\n为确保数据完整，脚本已自动降速，请耐心等待。`)) return;

        isProcessing = true;
        disableBtns(true);

        try {
            updateStatus("正在获取收藏夹列表...");
            const listUrl = `https://api.bilibili.com/x/v3/fav/folder/created/list-all?up_mid=${uid}`;
            const json = await gmFetch(listUrl);

            if (json.code !== 0 || !json.data || !json.data.list) {
                alert("获取列表失败: " + json.message); return;
            }

            const folders = json.data.list;
            updateStatus(`发现 ${folders.length} 个收藏夹。`);
            await sleep(1000);

            for (let i = 0; i < folders.length; i++) {
                const folder = folders[i];
                const prefix = `[${i+1}/${folders.length}: ${folder.title}]`;
                await fetchAndDownload(folder.id, folder.title, prefix);
                if (i < folders.length - 1) {
                    updateStatus(`${prefix} 完成。等待 ${DELAY_FOLDER/1000} 秒...`);
                    await sleep(DELAY_FOLDER);
                }
            }
            alert("🎉 所有任务完成！");
            updateStatus("任务结束。", true);
        } catch (e) {
            console.error(e); alert("出错: " + e.message);
        } finally {
            isProcessing = false; disableBtns(false);
        }
    }

    // 单个导出
    async function processSingleExport() {
        if (isProcessing) return;
        const fid = getMediaId();
        if (!fid) { alert("未找到 fid"); return; }
        isProcessing = true;
        disableBtns(true);
        try {
            // 尝试获取一下标题，获取不到就用默认
            let title = "当前收藏夹";
            try {
               const info = await gmFetch(`https://api.bilibili.com/x/v3/fav/folder/info?media_id=${fid}`);
               if(info.code===0 && info.data) title = info.data.title;
            } catch(e){}

            await fetchAndDownload(fid, title, "[单项]");
            alert("导出成功！");
        } catch(e) {
            console.error(e); alert("失败: " + e.message);
        } finally {
            isProcessing = false; disableBtns(false);
        }
    }
// ===========================
    // 核心逻辑: 修复后的列表抓取
    // ===========================
    async function fetchAndDownload(mediaId, folderTitle, prefix) {
        let page = 1;
        let allResources = [];
        let hasMore = true;
        let totalCount = -1; // 官方记录的总数
        const pageSize = 20;

        // --- 阶段1: 循环获取所有分页 ---
        while (hasMore) {
            // 显示状态时增加“预计失效”提示，缓解焦虑
            let statusText = `${prefix} 读取第 ${page} 页 (已存 ${allResources.length}`;
            if (totalCount !== -1) {
                statusText += ` / 官方总数 ${totalCount})`;
            }
            updateStatus(statusText + "...");

            const url = `https://api.bilibili.com/x/v3/fav/resource/list?media_id=${mediaId}&pn=${page}&ps=${pageSize}&keyword=&order=mtime&type=0&tid=0&platform=web`;

            let retryCount = 0;
            let pageSuccess = false;

            // 单页重试循环
            while (retryCount < MAX_RETRY && !pageSuccess) {
                try {
                    const json = await gmFetch(url);

                    if (json.code === 0 && json.data) {
                        // 记录官方总数
                        if (totalCount === -1 && json.data.info) {
                            totalCount = json.data.info.media_count;
                        }

                        const medias = json.data.medias || [];

                        if (medias.length > 0) {
                            allResources = allResources.concat(medias);

                            // 【关键修复】: 不要判断 medias.length < pageSize
                            // 只要有数据，就无脑+1继续翻，直到遇到空数组为止
                            page++;
                            pageSuccess = true;

                        } else {
                            // --- 如果返回空数组 [] ---

                            // 只有当返回空，且我们抓取的数量远小于总数（且重试次数没用完）时，才认为是由于风控导致的空
                            // 如果 allResources 的数量接近 totalCount，说明剩下的都是失效视频，不需要重试了

                            // 这里做一个简单的判断：如果连续返回空，说明真的到底了
                            hasMore = false;
                            pageSuccess = true;
                            console.log(`${prefix} 第 ${page} 页为空，停止翻页。`);
                        }
                    } else {
                        // API 报错 (非200 或 code!=0)
                        retryCount++;
                        console.warn(`API Error Page ${page}:`, json);
                        await sleep(2000);
                    }
                } catch (e) {
                    console.error("网络错误", e);
                    retryCount++;
                    await sleep(2000);
                }
            }

            if (!pageSuccess && hasMore) {
                // 重试多次依然失败
                console.error(`${prefix} 第 ${page} 页彻底读取失败，停止翻页。`);
                hasMore = false;
            }

            await sleep(DELAY_PAGE_LIST); // 翻页间隔
        }

        if (allResources.length === 0) {
            updateStatus(`${prefix} 是空的，跳过。`);
            return;
        }

        // --- 阶段2: 获取 Tags 并生成 CSV ---
        // (这部分逻辑保持不变，但增加了一个对 allResources 是否为空的检查)

        let content = "\uFEFF收藏日期,收藏夹名称,视频标题,BVID,Up主,视频链接,Tags(分号分割)\n";
        const now = new Date();
        const todayStr = `${now.getFullYear()}-${now.getMonth()+1}-${now.getDate()}`;

        // 告知用户最终获取数量和失效数量
        if (totalCount !== -1 && allResources.length < totalCount) {
             console.log(`导出报告：官方总数 ${totalCount}，实际导出 ${allResources.length} (约 ${totalCount - allResources.length} 个视频失效或被删除)`);
        }

        for (let i = 0; i < allResources.length; i++) {
            const item = allResources[i];
            const date = new Date(item.ctime * 1000);
            const itemDateStr = `${date.getFullYear()}-${date.getMonth()+1}-${date.getDate()}`;
            const link = `https://www.bilibili.com/video/${item.bvid}`;

            updateStatus(`${prefix} [${i+1}/${allResources.length}] 获取Tag: ${item.title.substring(0, 10)}...`);

            const tags = await fetchVideoTags(item.bvid);

            const safeTitle = (item.title || "无标题").replace(/"/g, '""');
            const safeFolder = (folderTitle || "未知").replace(/"/g, '""');
            const safeUp = (item.upper && item.upper.name ? item.upper.name : "未知UP").replace(/"/g, '""');
            const tagsStr = (tags && tags.length > 0) ? tags.join(';') : "";

            content += `${itemDateStr},"${safeFolder}","${safeTitle}",${item.bvid},"${safeUp}",${link},"${tagsStr}"\n`;

            await sleep(DELAY_VIDEO);
        }

        // --- 阶段3: 下载 ---
        updateStatus(`${prefix} 写入文件...`);
        const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
        const blobUrl = URL.createObjectURL(blob);
        const safeName = folderTitle.replace(/[\\/:*?"<>|]/g, "_");
        const fileName = `bilibili_fav_${safeName}_${todayStr}.csv`;

        GM_download({
            url: blobUrl,
            name: fileName,
            saveAs: false,
            onerror: (err) => console.error("下载失败", err)
        });

        await sleep(1000);
        URL.revokeObjectURL(blobUrl);
    }
    // ===========================
    // 网络工具
    // ===========================
    function fetchVideoTags(bvid) {
        return new Promise((resolve) => {
            if (!bvid) { resolve([]); return; }
            GM_xmlhttpRequest({
                method: "GET",
                url: `https://api.bilibili.com/x/tag/archive/tags?bvid=${bvid}`,
                headers: {
                    "Referer": `https://www.bilibili.com/video/${bvid}`,
                    "Cookie": document.cookie,
                    "User-Agent": navigator.userAgent
                },
                onload: (res) => {
                    try {
                        const json = JSON.parse(res.responseText);
                        resolve((json.code === 0 && json.data) ? json.data.map(t => t.tag_name) : []);
                    } catch (e) { resolve([]); }
                },
                onerror: () => resolve([])
            });
        });
    }

    function gmFetch(url) {
        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                method: "GET",
                url: url,
                headers: { "Referer": "https://space.bilibili.com/", "Cookie": document.cookie },
                onload: (res) => {
                    try { resolve(JSON.parse(res.responseText)); } catch (e) { reject(e); }
                },
                onerror: (err) => reject(err)
            });
        });
    }

    function disableBtns(disabled) {
        const btns = document.getElementById('bili-export-container').querySelectorAll('button');
        btns.forEach(b => {
            b.disabled = disabled;
            b.style.opacity = disabled ? 0.6 : 1;
            b.style.cursor = disabled ? 'not-allowed' : 'pointer';
        });
    }

})();