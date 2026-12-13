from __future__ import annotations

from pathlib import Path

from huaweicloudsdkcore.auth.credentials import BasicCredentials
from huaweicloudsdkprojectman.v4 import ListProjectsV4Request, ProjectManClient
from huaweicloudsdkprojectman.v4.region.projectman_region import ProjectManRegion
from huaweicloudsdkcodeartsrepo.v4 import CodeArtsRepoClient
from huaweicloudsdkcodeartsrepo.v4.region.codeartsrepo_region import CodeArtsRepoRegion

env = {}
for line in Path(r"D:\Develop\ICT创新赛\.deploy\huaweicloud.env").read_text(encoding="utf-8").splitlines():
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        env[k.strip()] = v.strip()
creds = BasicCredentials(env["HUAWEI_AK"], env["HUAWEI_SK"])
for region in ["cn-north-4", "cn-east-3"]:
    try:
        client = ProjectManClient.new_builder().with_credentials(creds).with_region(ProjectManRegion.value_of(region)).build()
        response = client.list_projects_v4(ListProjectsV4Request(offset=0, limit=50))
        print("region", region, "projects", getattr(response, "total", None))
        for project in response.projects or []:
            print(" ", project.project_id, project.name, getattr(project, "project_type", None))
    except Exception as exc:  # noqa: BLE001
        print(region, "project ERR", type(exc).__name__, str(exc)[:400])
    try:
        repo = CodeArtsRepoClient.new_builder().with_credentials(creds).with_region(CodeArtsRepoRegion.value_of(region)).build()
        print("repo client ok", [n for n in dir(repo) if n == 'list_current_user_repositories'])
    except Exception as exc:  # noqa: BLE001
        print(region, "repo ERR", type(exc).__name__, str(exc)[:300])
