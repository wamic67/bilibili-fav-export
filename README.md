# Bilibili Favorites Exporter & Analyzer | B站收藏夹导出与分析神器

![Version](https://img.shields.io/badge/version-v10.0-blue) ![Python](https://img.shields.io/badge/python-3.x-yellow) ![Tampermonkey](https://img.shields.io/badge/extension-Tampermonkey-green)

这是一个强大的 Bilibili 收藏夹导出工具，包含 **Tampermonkey 油猴脚本** 和 **Python 数据分析辅助脚本**。

它可以帮助你将 B 站收藏夹内容导出为 **CSV (用于数据分析)** 或 **Markdown (用于 Obsidian/Notion 笔记)**，并完美解决了 B 站接口的**400条数量限制**问题。

## ✨ 主要功能

* **全量导出**：采用 `IDS` + `View` 双重接口策略，突破 B 站 Web 端 API 单个收藏夹只能查看前 20 页 (400条) 的限制，支持导出 1000+ 视频的大型收藏夹。
* **批量导出**：支持一键扫描并导出账号下**所有**创建的收藏夹。
* **数据详尽**：抓取内容包含 **视频标题、BVID、UP主、完整 Tags、收藏时间、视频链接**。
* **智能防风控**：内置延时和重试机制，防止因请求过快导致的 IP 封禁或数据截断。
* **分析工具**：附带 Python 脚本，可将批量导出的多个 CSV 文件一键合并并按时间排序，还可以对tag的出现频次进行分析。

## 🚀 安装与使用 (JS 脚本)

### 前置要求

* 浏览器 (Chrome / Edge / Firefox)
* [Tampermonkey](https://www.tampermonkey.net/) 扩展插件

### 安装步骤

1.  在浏览器中安装 Tampermonkey。
2.  点击 Tampermonkey 图标 -> "添加新脚本"。
3.  将仓库中的 `bilibili_fav_export.js` 代码完整复制并粘贴进去。
4.  保存脚本 (`Ctrl+S`)。

### 如何导出

1.  访问 Bilibili 个人空间的收藏夹页面 (例如: `https://space.bilibili.com/你的UID/favlist`)。
2.  页面右下角会出现两个悬浮按钮：
    * **🔵 导出当前 (全量CSV)**：仅导出当前正在浏览的收藏夹。
    * **🟣 批量导出所有 (全量CSV)**：自动遍历你创建的所有收藏夹并逐个下载。
3.  点击按钮，脚本将自动运行。请耐心等待，切勿关闭页面。
    * *注：全量模式下，800个视频大约需要 8-10 分钟，以保证数据完整且不被风控。*

---

### 📊 数据合并与分析 (Python)

当你使用“批量导出”功能下载了多个 CSV 文件后，可以使用本仓库提供的 Python 脚本将它们合并为一个总表。

### 前置要求

* Python 3.x
* Pandas 库

### 使用步骤

1. 安装依赖：

   ```bash
   pip install pandas
   ```

2. 将仓库 `merge_tools/` 目录下的 `merge_csv.py` 放到你下载 CSV 文件的文件夹中。

3. 运行脚本：

   ```bash
   python merge_csv.py
   ```

4. 程序会自动扫描当前目录下所有 `bilibili_fav_*.csv` 文件，合并去重，并按**收藏时间倒序**输出为一个新的文件 `bilibili_fav_MERGED_ALL.csv`。

5. 运行程序:

   ```bash
   python tag_stats.py
   ```

6. 程序会将上面的`bilibili_fav_MERGED_ALL.csv`进行进一步的分析, 将tag的出现频率统计出来, 并得到`tag_stats.csv`和前十的柱状图

---

## 🛠️ 常见问题 (FAQ)

**Q: 为什么导出速度比较慢？**
A: 为了突破 400 条限制，脚本需要逐个视频请求详情接口。为了防止被 B 站判定为爬虫攻击 (导致 IP 被封或 Tag 获取失败)，我们设置了严格的请求间隔。请喝杯咖啡，耐心等待。

**Q: 导出的 CSV 在 Excel 打开是乱码？**
A: 脚本默认使用 `UTF-8-SIG` 编码保存，通常 Excel 能自动识别。如果仍然乱码，请在 Excel 中使用 "数据 -> 从文本/CSV 导入" 功能，并选择 UTF-8 编码。

## ⚠️ 免责声明

* 本工具仅供个人学习和数据备份使用。
* 请勿使用本工具进行恶意爬取或商业用途。
* 脚本涉及的 API 可能随 B 站更新而失效，作者不保证长期可用性。

## 📄 License

MIT License