# 2026-12 开源项目调研与本轮落地

本轮通过 GitHub 连接器读取项目实际 README、Arches 许可，并核对 WebODM 的仓库迁移。这里记录借鉴的具体方向、已实现内容和没有接入的能力；未将其他仓库的代码或成品三维模型直接复制为本项目成果。

| 项目 | 核对的来源 | 适合本系统的做法 | 本轮处理 |
| --- | --- | --- | --- |
| [Arches](https://github.com/archesproject/arches) | README blob `71e1a355f2c711a3c4aa853b039244234b13cdf8`；`LICENSE.txt`，AGPL-3.0 | 遗产资源档案、空间记录与可追溯来源，不只是一串地图标记 | 增加遗产项目—组成部分层级，逐点保存来源、名录标识、许可、原始位置与快照时间，并贯通备份 |
| [Smithsonian Voyager](https://github.com/Smithsonian/dpo-voyager) | README blob `e8b3f5c37d994e739d6215adecee9790d6902d93`；Apache-2.0 | 让三维、文章、导览与资料一起解释藏品，并保留质量检查环节 | 档案详情集成概述、组成地图、实拍资料、来源与下载；沿用已有高斯质量核验，不复制 Smithsonian 的成品模型 |
| [WebODM](https://github.com/WebODM/WebODM) | README blob `9c7a9b33fd62847da00c69687a70d6866d249e19`；AGPL-3.0 | 清楚区分正射、点云、DEM、纹理模型及高斯等成果，并保留可下载产品 | 本轮把名录点、现场摄影和既有高斯创作成果保持明确类型；未安装或连接它的任务后端 |
| [Potree](https://github.com/potree/potree) | README blob `1150a877ba77d8c56ad5c20acd5217588941538c` | 大点云的分层加载、分类、定向摄影与量测工具 | 作为后续大规模实测点云接入方向；本轮不对未标定高斯增加“米制量测” |

WebODM 原 `OpenDroneMap/WebODM` URL 当前重定向到 `WebODM/WebODM`。新的 README 明确列出其与 OpenDroneMap 的关系变化，不能继续照抄旧部署文档或声称当前 WebODM 使用旧引擎。本轮没有升级本项目依赖或下载执行外部训练引擎。

许可方面，本轮借鉴资源组织与操作流程，自行实现本项目 React 代码；没有把 AGPL 项目的实现片段直接搬入仓库。UNESCO DataHub 数据和 Commons 照片按各自独立许可发布，详见 [开放遗产库说明](open-heritage-library.md) 和公开资产包中的来源文件。

后续优先级：有明确主体与许可的国内多视角实拍采集、可核验坐标/尺度的相机解算、训练质量检查，再考虑任务服务。开源项目具备某项能力，不代表本地系统已经连接了对应后端。
