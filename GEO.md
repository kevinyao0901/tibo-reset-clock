# 世界地图数据

## 三维地球纹理

影像来自 NASA Earth Observatory。两张图片都按等距经纬投影存为 2048 × 1024 像素的 JPEG，北侧在上，中央为本初子午线。纹理是历史观测合成图，昼夜分界由网页另行计算。

- [夜间灯光](public/earth-night.jpg) 来自 [Black Marble 2016 彩色全球图](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/)，基于 Suomi NPP 卫星数据。[原始 JPEG](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_01deg.jpg) 为 3600 × 1800 像素。
- [白天地表](public/earth-day.jpg) 来自 Reto Stöckli 制作的 [Blue Marble Next Generation 地形版](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography/)，采用 2004 年 8 月的合成图。[原始 JPEG](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography/august/world.topo.200408.3x5400x2700.jpg) 为 5400 × 2700 像素，带陆地地形阴影，不含海底地形。

[NASA 图像及媒体使用指南](https://www.nasa.gov/nasa-brand-center/images-and-media/)允许在信息展示网页和计算机模拟中使用其公开纹理，应注明来源。两项来源均未标注第三方版权限制。本工具与 NASA 无隶属关系。

## 陆地

[land.json](public/land.json) 使用 [Natural Earth 1:50m 陆地](https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-land/) 与[湖泊数据](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_lakes.geojson)。两者均为[公共领域数据](https://www.naturalearthdata.com/about/terms-of-use/)。源文件取自 Natural Earth 仓库的 `geojson/ne_50m_land.geojson` 和 `geojson/ne_50m_lakes.geojson`。

文件是 640 个闭合环组成的数组。环内每个点按经度、纬度排列，单位为度。以 0.12° 为容差执行 Douglas–Peucker 简化并保留两位小数，省略过小的岛屿，补入 17 个大湖内环。换日线两侧的陆地分开绘制，南极底边使用额外顶点避免跨越 360°。把每个环加入同一路径并使用 Canvas 的 `evenodd` 填充规则即可保留内陆水域。

## 地点和时区

[cities.json](public/cities.json) 收录 260 个地点，提供中文名、英文名、IANA 时区标识符和近似经纬度。部分坐标来自 [IANA 公开的 zone.tab](https://data.iana.org/time-zones/tzdb/zone.tab)，其余为补充的城市中心坐标。地点名称按中英文常用写法整理。它用于展示和手动点选，无法据此精确判定时区边界。

时差和夏令时由浏览器 `Intl.DateTimeFormat` 按所选时区及目标日期计算。设备的[时区数据库](https://www.iana.org/time-zones)版本会影响近期规则变更的显示。贝克岛的 `Etc/GMT+12` 对应 UTC−12。乌鲁木齐提供北京时间与新疆时间两种选项。
