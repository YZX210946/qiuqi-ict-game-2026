from __future__ import annotations

from pathlib import Path

from huaweicloudsdkcore.auth.credentials import BasicCredentials
from huaweicloudsdkecs.v2 import EcsClient, ListServersDetailsRequest
from huaweicloudsdkecs.v2.region.ecs_region import EcsRegion
from huaweicloudsdkeip.v2 import EipClient, ListPublicipsRequest
from huaweicloudsdkeip.v2.region.eip_region import EipRegion

env = {}
for line in Path(r"D:\Develop\ICT创新赛\.deploy\huaweicloud.env").read_text(encoding="utf-8").splitlines():
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        env[k.strip()] = v.strip()

region = env["HUAWEI_REGION"]
creds = BasicCredentials(env["HUAWEI_AK"], env["HUAWEI_SK"])

try:
    ecs = EcsClient.new_builder().with_credentials(creds).with_region(EcsRegion.value_of(region)).build()
    response = ecs.list_servers_details(ListServersDetailsRequest())
    print("ecs status", response)
    for server in response.servers or []:
        print("ecs", server.id, server.name, server.status, server.addresses)
except Exception as exc:  # noqa: BLE001
    print("ecs error", type(exc).__name__, str(exc)[:500])

try:
    eip = EipClient.new_builder().with_credentials(creds).with_region(EipRegion.value_of(region)).build()
    response = eip.list_publicips(ListPublicipsRequest())
    print("eip status", response)
    for item in response.publicips or []:
        print("eip", item.id, item.public_ip, item.status, item.port_id)
except Exception as exc:  # noqa: BLE001
    print("eip error", type(exc).__name__, str(exc)[:500])
