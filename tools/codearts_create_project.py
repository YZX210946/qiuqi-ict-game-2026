from __future__ import annotations

from pathlib import Path

from huaweicloudsdkcore.auth.credentials import BasicCredentials
from huaweicloudsdkprojectman.v4 import CreateProjectV4Request, CreateProjectV4RequestBody, ProjectManClient
from huaweicloudsdkprojectman.v4.region.projectman_region import ProjectManRegion

env = {}
for line in Path(r"D:\Develop\ICT创新赛\.deploy\huaweicloud.env").read_text(encoding="utf-8").splitlines():
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        env[k.strip()] = v.strip()
creds = BasicCredentials(env["HUAWEI_AK"], env["HUAWEI_SK"])
client = ProjectManClient.new_builder().with_credentials(creds).with_region(ProjectManRegion.value_of("cn-north-4")).build()
for project_type in ["scrum", "basic", "normal"]:
    try:
        response = client.create_project_v4(
            CreateProjectV4Request(
                body=CreateProjectV4RequestBody(
                    project_name="qiuqi-ict-2026",
                    description="求其 · 极简解压小游戏合集",
                    project_type=project_type,
                )
            )
        )
        print("created", project_type, response)
        break
    except Exception as exc:  # noqa: BLE001
        print("try", project_type, "ERR", type(exc).__name__, str(exc)[:500])
