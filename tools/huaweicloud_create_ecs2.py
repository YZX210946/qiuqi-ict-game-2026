from __future__ import annotations

import json
import time
from pathlib import Path

from huaweicloudsdkcore.auth.credentials import BasicCredentials
from huaweicloudsdkecs.v2 import (
    CreateServersRequest,
    CreateServersRequestBody,
    EcsClient,
    PostPaidServer,
    PostPaidServerNic,
    PostPaidServerPublicip,
    PostPaidServerRootVolume,
    PostPaidServerSecurityGroup,
    ShowServerRequest,
)
from huaweicloudsdkecs.v2.region.ecs_region import EcsRegion
from huaweicloudsdkeip.v2 import EipClient, ListPublicipsRequest
from huaweicloudsdkeip.v2.region.eip_region import EipRegion

ROOT = Path(r"D:\Develop\ICT创新赛")
ENV_PATH = ROOT / ".deploy" / "huaweicloud.env"
RESULT_PATH = ROOT / ".deploy" / "ecs.json"
KEY_PATH = ROOT / ".deploy" / "ecs_key"
REGION = "cn-north-4"
AZ = "cn-north-4a"
IMAGE_ID = "89ac6e18-d938-4b0d-b038-bcdb03a1b87f"
VPC_ID = "505ba99b-aa17-4767-9f31-ae735335b2b8"
SUBNET_ID = "f111d84d-5f6e-4bc4-bc5d-53d4a81b8d46"
SG_ID = "95ee8fe5-4c77-4855-b32a-2dc603610c00"
EIP_ID = "8dcc3f6a-916d-4d5a-b8dd-53b44f365b3f"
PUBLIC_IP = "113.44.225.34"

env = {}
for line in ENV_PATH.read_text(encoding="utf-8").splitlines():
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        env[k.strip()] = v.strip()
creds = BasicCredentials(env["HUAWEI_AK"], env["HUAWEI_SK"])
ecs = EcsClient.new_builder().with_credentials(creds).with_region(EcsRegion.value_of(REGION)).build()


def wait_server(server_id: str):
    for _ in range(120):
        response = ecs.show_server(ShowServerRequest(server_id=server_id))
        if response.server.status == "ACTIVE":
            return response.server
        if response.server.status == "ERROR":
            raise RuntimeError(f"ECS {server_id} ERROR")
        time.sleep(5)
    raise TimeoutError("ECS not ACTIVE")


server = ecs.create_servers(
    CreateServersRequest(
        body=CreateServersRequestBody(
            server=PostPaidServer(
                name="qiuqi-web",
                image_ref=IMAGE_ID,
                flavor_ref="s6.small.1",
                availability_zone=AZ,
                vpcid=VPC_ID,
                nics=[PostPaidServerNic(subnet_id=SUBNET_ID)],
                security_groups=[PostPaidServerSecurityGroup(id=SG_ID)],
                key_name="qiuqi-ecs-key",
                root_volume=PostPaidServerRootVolume(volumetype="GPSSD", size=40),
                publicip=PostPaidServerPublicip(id=EIP_ID, delete_on_termination=False),
                count=1,
            )
        )
    )
).servers[0]
print("server creating", server.id)
server = wait_server(server.id)
print("server ACTIVE", server.id)
server = ecs.show_server(ShowServerRequest(server_id=server.id)).server
port_id = None
for entries in (server.addresses or {}).values():
    for entry in entries:
        if isinstance(entry, dict) and entry.get("OS-EXT-IPS:port_id"):
            port_id = entry["OS-EXT-IPS:port_id"]
            break
print("port_id", port_id)

RESULT_PATH.write_text(
    json.dumps(
        {
            "region": REGION,
            "vpc_id": VPC_ID,
            "subnet_id": SUBNET_ID,
            "security_group_id": SG_ID,
            "eip_id": EIP_ID,
            "public_ip": PUBLIC_IP,
            "server_id": server.id,
            "port_id": port_id,
            "key_path": str(KEY_PATH),
            "image_id": IMAGE_ID,
            "flavor": "s6.small.1",
            "az": AZ,
        },
        ensure_ascii=False,
        indent=2,
    ),
    encoding="utf-8",
)
print("saved", RESULT_PATH)
print("PUBLIC_IP", PUBLIC_IP)
