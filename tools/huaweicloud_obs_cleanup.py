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
for bucket in ["qiuqi-web-e05d82"]:
    try:
        listing = client.listObjects(bucket, max_keys=10)
        count = len(listing.body.contents or []) if listing.status < 300 else -1
        print(bucket, "objects", count)
        if count == 0:
            response = client.deleteBucket(bucket)
            print(bucket, "delete", response.status)
        else:
            print(bucket, "not empty, kept")
    except Exception as exc:  # noqa: BLE001
        print(bucket, "error", str(exc)[:300])
client.close()
