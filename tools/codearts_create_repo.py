from __future__ import annotations

from pathlib import Path

from huaweicloudsdkcore.auth.credentials import BasicCredentials
from huaweicloudsdkcodeartsrepo.v3 import CodeArtsRepoClient, CreateRepoRequest, CreateRepositoryRequest
from huaweicloudsdkcodeartsrepo.v4.region.codeartsrepo_region import CodeArtsRepoRegion

env = {}
for line in Path(r"D:\Develop\ICT创新赛\.deploy\huaweicloud.env").read_text(encoding="utf-8").splitlines():
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        env[k.strip()] = v.strip()
client = CodeArtsRepoClient.new_builder().with_credentials(
    BasicCredentials(env["HUAWEI_AK"], env["HUAWEI_SK"])
).with_region(CodeArtsRepoRegion.value_of("cn-north-4")).build()
response = client.create_repository(
    CreateRepositoryRequest(
        body=CreateRepoRequest(
            import_members=1,
            name="qiuqi-game",
            project_uuid="26b57eac5ffe4794b2cd2326f911cd64",
            visibility_level=0,
            description="求其 · 极简解压小游戏合集",
            enable_readme=1,
        )
    )
)
print(response)
