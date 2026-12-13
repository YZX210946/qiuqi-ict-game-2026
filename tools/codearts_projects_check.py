from __future__ import annotations

from pathlib import Path

from huaweicloudsdkcore.auth.credentials import BasicCredentials
from huaweicloudsdkprojectman.v4 import ProjectManClient
from huaweicloudsdkprojectman.v4.region.projectman_region import ProjectManRegion

env = {}
for line in Path(r"D:\Develop\ICT创新赛\.deploy\huaweicloud.env").read_text(encoding="utf-8").splitlines():
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        env[k.strip()] = v.strip()
creds = BasicCredentials(env["HUAWEI_AK"], env["HUAWEI_SK"])
for region in ["cn-north-4", "cn-east-3", "cn-south-1", "cn-north-1"]:
    try:
        client = ProjectManClient.new_builder().with_credentials(creds).with_region(ProjectManRegion.value_of(region)).build()
        print(region, "client ok")
        print([n for n in dir(client) if n.startswith('list_projects')])
    except Exception as exc:  # noqa: BLE001
        print(region, "ERR", type(exc).__name__, str(exc)[:200])
