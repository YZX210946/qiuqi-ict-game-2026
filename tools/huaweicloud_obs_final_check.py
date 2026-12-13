from __future__ import annotations

from pathlib import Path
from obs import ObsClient

env = {}
for line in Path(r"D:\Develop\ICT创新赛\.deploy\huaweicloud.env").read_text(encoding="utf-8").splitlines():
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        env[k.strip()] = v.strip()
client = ObsClient(
    access_key_id=env["HUAWEI_AK"],
    secret_access_key=env["HUAWEI_SK"],
    server=env["HUAWEI_OBS_ENDPOINT"],
    timeout=20,
)
response = client.listBuckets()
print("buckets", response.status)
for bucket in response.body.buckets or []:
    print(" ", bucket.name, getattr(bucket, "location", ""))
client.close()
