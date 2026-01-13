import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
from collections import Counter


def analyze_bilibili_tags(input_file, output_csv='tag_stats.csv', output_img='top10_tags.png'):
    # 1. 读取CSV文件
    try:
        df = pd.read_csv(input_file)
        print(f"成功读取文件: {input_file}")
    except Exception as e:
        print(f"读取文件失败: {e}")
        return

    # 2. 提取并统计Tags
    all_tags = []
    # 遍历每一行
    for tags_str in df['Tags(分号分割)']:
        if pd.isna(tags_str):
            continue
        # 以分号分割，去除首尾空格
        # 使用set()对单个视频内的tag去重，防止同一个视频刷同一个tag导致虚高
        tags_list = list(set([t.strip() for t in tags_str.split(';') if t.strip()]))
        all_tags.extend(tags_list)

    # 计数
    tag_counts = Counter(all_tags)

    # 转换为DataFrame
    result_df = pd.DataFrame(tag_counts.most_common(), columns=['Tag', 'Count'])

    # 3. 保存完整结果到CSV
    # 使用 utf-8-sig 编码，防止Excel打开中文乱码
    result_df.to_csv(output_csv, index=False, encoding='utf-8-sig')
    print(f"统计结果已保存至: {output_csv}")

    # 4. 可视化前10名
    top_10 = result_df.head(10)

    # 设置绘图风格和字体（尝试解决中文乱码问题）
    plt.figure(figsize=(12, 8))
    sns.set_style("whitegrid")
    # Windows/Linux下常用的中文字体设置，根据本地环境可能需要调整
    plt.rcParams['font.sans-serif'] = ['SimHei', 'Microsoft YaHei', 'Arial Unicode MS', 'sans-serif']
    plt.rcParams['axes.unicode_minus'] = False

    # 绘制柱状图
    sns.barplot(data=top_10, x='Tag', y='Count', palette='viridis')

    plt.title('Top 10 Bilibili Tags Frequency', fontsize=16)
    plt.xlabel('Tag', fontsize=12)
    plt.ylabel('Frequency', fontsize=12)
    plt.xticks(rotation=45)
    plt.tight_layout()

    # 保存图片
    plt.savefig(output_img)
    print(f"柱状图已保存至: {output_img}")
    # plt.show() # 如果在Jupyter或本地IDE中运行，可以取消注释

# --- 使用示例 ---
# 请确保您的目录下有对应的csv文件
analyze_bilibili_tags('bilibili_fav_MERGED_ALL.csv')