import pandas as pd
import glob
import os


def merge_csv_files():
    # 1. 寻找当前目录下所有的 bilibili_fav 开头的 csv 文件
    csv_files = glob.glob("bilibili_fav_*.csv")

    if not csv_files:
        print("❌ 未找到任何 bilibili_fav_*.csv 文件，请确认脚本位置。")
        return

    print(f"📂 发现 {len(csv_files)} 个CSV文件，准备合并...")

    # 2. 读取并合并
    df_list = []
    for file in csv_files:
        try:
            # 读取CSV，注意要跳过可能存在的BOM (utf-8-sig)
            df = pd.read_csv(file, encoding='utf-8-sig')
            # 添加一列来源文件名，方便溯源（可选）
            df['来源收藏夹'] = file
            df_list.append(df)
            print(f"  ✅ 读取成功: {file} ({len(df)} 条数据)")
        except Exception as e:
            print(f"  ❌ 读取失败: {file}, 错误: {e}")

    if not df_list:
        return

    # 合并所有数据
    merged_df = pd.concat(df_list, ignore_index=True)

    # 3. 数据清洗与排序
    print("🔄 正在处理数据格式与排序...")

    # 将 '收藏日期' 转换为 datetime 对象以便排序
    # 注意：你的CSV里日期格式可能是 2025-1-12，pandas通常能自动识别
    merged_df['收藏日期_dt'] = pd.to_datetime(merged_df['收藏日期'], errors='coerce')

    # 按时间降序排列 (最新的在最上面)，如果想要升序改 ascending=True
    merged_df = merged_df.sort_values(by='收藏日期_dt', ascending=False)

    # 删除辅助用的日期对象列
    merged_df = merged_df.drop(columns=['收藏日期_dt'])

    # 4. 导出
    output_file = "bilibili_fav_MERGED_ALL.csv"
    # 导出时带上 utf-8-sig (解决Excel乱码)
    merged_df.to_csv(output_file, index=False, encoding='utf-8-sig')

    print(f"\n🎉 合并完成！\n📄 输出文件: {output_file}\n📊 总数据量: {len(merged_df)} 条")


if __name__ == "__main__":
    merge_csv_files()