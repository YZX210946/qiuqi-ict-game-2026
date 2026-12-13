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
bucket = env["HUAWEI_OBS_BUCKET"]
for name, method in [
    ("acl", lambda: client.getBucketAcl(bucket)),
    ("policy", lambda: client.getBucketPolicy(bucket)),
    ("website", lambda: client.getBucketWebsite(bucket)),
    ("public", lambda: client.getBucketPublicStatus(bucket)),
]:
    try:
        response = method()
        print(name, "status", response.status)
        body = getattr(response, "body", None)
        print("  body", str(body)[:1000])
    except Exception as exc:  # noqa: BLE001
        print(name, "exception", type(exc).__name__, str(exc)[:300])

for key in ["index.html", "_expo/static/js/web/index.js"]:
    try:
        response = client.getObjectAcl(bucket, key)
        print("object", key, "acl status", response.status, str(getattr(response, "body", ""))[:400])
    except Exception as exc:  # noqa: BLE001
        print("object", key, "exception", str(exc)[:200])
client.close()
