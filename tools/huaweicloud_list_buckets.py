from __future__ import annotations

import csv
from pathlib import Path

from obs import ObsClient

cred_path = Path(r"D:\下载\credentials.csv")
with cred_path.open(encoding="utf-8-sig", newline="") as handle:
    row = next(csv.DictReader(handle))
ak = row["Access Key Id"].strip()
sk = row["Secret Access Key"].strip()
print("user", row["User Name"], "ak_prefix", ak[:4], "ak_len", len(ak), "sk_len", len(sk))

for region in ["cn-southwest-2", "cn-north-4", "cn-east-3", "cn-north-1", "cn-south-1"]:
    endpoint = f"obs.{region}.myhuaweicloud.com"
    client = ObsClient(
        access_key_id=ak,
        secret_access_key=sk,
        server=endpoint,
        timeout=20,
        max_retry_count=1,
    )
    try:
        response = client.listBuckets()
        print(region, "status", response.status)
        if response.status < 300:
            for bucket in response.body.buckets or []:
                print("  bucket", bucket.name, "location", getattr(bucket, "location", None))
        else:
            print("  error", getattr(response, "errorCode", None), getattr(response, "errorMessage", None))
    except Exception as exc:  # noqa: BLE001
        print(region, "exception", type(exc).__name__, str(exc)[:200])
    finally:
        client.close()
