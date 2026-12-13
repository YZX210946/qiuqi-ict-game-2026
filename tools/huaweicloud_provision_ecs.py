"""创建一台用于部署「求其」的华为云 ECS、VPC 和 EIP。

只运行一次。资源 ID 会写入 .deploy/ecs.json，私钥在 .deploy/ecs_key。
"""

from __future__ import annotations

import json
import subprocess
import time
from pathlib import Path

from huaweicloudsdkcore.auth.credentials import BasicCredentials
from huaweicloudsdkecs.v2 import (
    CreateServersRequest,
    CreateServersRequestBody,
    EcsClient,
    NovaCreateKeypairOption,
    NovaCreateKeypairRequest,
    NovaCreateKeypairRequestBody,
    PostPaidServer,
    PostPaidServerNic,
    PostPaidServerPublicip,
    PostPaidServerRootVolume,
    PostPaidServerSecurityGroup,
    ShowServerRequest,
)
from huaweicloudsdkecs.v2.region.ecs_region import EcsRegion
from huaweicloudsdkeip.v2 import (
    CreatePublicipBandwidthOption,
    CreatePublicipOption,
    CreatePublicipRequest,
    CreatePublicipRequestBody,
    EipClient,
)
from huaweicloudsdkeip.v2.region.eip_region import EipRegion
from huaweicloudsdkvpc.v2 import (
    CreateSecurityGroupOption,
    CreateSecurityGroupRequest,
    CreateSecurityGroupRequestBody,
    CreateSecurityGroupRuleOption,
    CreateSecurityGroupRuleRequest,
    CreateSecurityGroupRuleRequestBody,
    CreateSubnetOption,
    CreateSubnetRequest,
    CreateSubnetRequestBody,
    CreateVpcOption,
    CreateVpcRequest,
    CreateVpcRequestBody,
    VpcClient,
)
from huaweicloudsdkvpc.v2.region.vpc_region import VpcRegion

ROOT = Path(__file__).resolve().parents[1]
ENV_PATH = ROOT / ".deploy" / "huaweicloud.env"
RESULT_PATH = ROOT / ".deploy" / "ecs.json"
KEY_PATH = ROOT / ".deploy" / "ecs_key"
REGION = "cn-north-4"
AZ = "cn-north-4a"
IMAGE_ID = "89ac6e18-d938-4b0d-b038-bcdb03a1b87f"  # Ubuntu 22.04 server 64bit

env = {}
for line in ENV_PATH.read_text(encoding="utf-8").splitlines():
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        env[k.strip()] = v.strip()
creds = BasicCredentials(env["HUAWEI_AK"], env["HUAWEI_SK"])
vpc_client = VpcClient.new_builder().with_credentials(creds).with_region(VpcRegion.value_of(REGION)).build()
ecs_client = EcsClient.new_builder().with_credentials(creds).with_region(EcsRegion.value_of(REGION)).build()
eip_client = EipClient.new_builder().with_credentials(creds).with_region(EipRegion.value_of(REGION)).build()


def wait_server(server_id: str):
    for _ in range(120):
        response = ecs_client.show_server(ShowServerRequest(server_id=server_id))
        status = response.server.status
        if status == "ACTIVE":
            return response.server
        if status == "ERROR":
            raise RuntimeError(f"ECS {server_id} entered ERROR")
        time.sleep(5)
    raise TimeoutError(f"ECS {server_id} not ACTIVE in 10 minutes")


# 1. VPC / subnet
vpc = vpc_client.create_vpc(
    CreateVpcRequest(body=CreateVpcRequestBody(vpc=CreateVpcOption(name="qiuqi-vpc", cidr="192.168.10.0/24")))
).vpc
print("vpc", vpc.id)
subnet = vpc_client.create_subnet(
    CreateSubnetRequest(
        body=CreateSubnetRequestBody(
            subnet=CreateSubnetOption(
                name="qiuqi-subnet",
                cidr="192.168.10.0/26",
                vpc_id=vpc.id,
                gateway_ip="192.168.10.1",
            )
        )
    )
).subnet
print("subnet", subnet.id)

# 2. security group + rules
sg = vpc_client.create_security_group(
    CreateSecurityGroupRequest(
        body=CreateSecurityGroupRequestBody(
            security_group=CreateSecurityGroupOption(name="qiuqi-web-sg", vpc_id=vpc.id)
        )
    )
).security_group
print("sg", sg.id)
for port in (22, 80, 443):
    vpc_client.create_security_group_rule(
        CreateSecurityGroupRuleRequest(
            body=CreateSecurityGroupRuleRequestBody(
                security_group_rule=CreateSecurityGroupRuleOption(
                    security_group_id=sg.id,
                    direction="ingress",
                    ethertype="IPv4",
                    protocol="TCP",
                    port_range_min=port,
                    port_range_max=port,
                    remote_ip_prefix="0.0.0.0/0",
                )
            )
        )
    )
print("sg rules ok")
vpc_client.create_security_group_rule(
    CreateSecurityGroupRuleRequest(
        body=CreateSecurityGroupRuleRequestBody(
            security_group_rule=CreateSecurityGroupRuleOption(
                security_group_id=sg.id,
                direction="egress",
                ethertype="IPv4",
                remote_ip_prefix="0.0.0.0/0",
            )
        )
    )
)
print("sg egress ok")

# 3. keypair
if not KEY_PATH.exists():
    subprocess.run(
        [
            r"C:\Windows\System32\OpenSSH\ssh-keygen.exe",
            "-t", "rsa", "-b", "4096",
            "-f", str(KEY_PATH),
            "-N", "",
            "-C", "qiuqi-ecs",
        ],
        check=True,
        capture_output=True,
    )
public_key = (KEY_PATH.with_suffix(".pub")).read_text(encoding="utf-8").strip()
ecs_client.nova_create_keypair(
    NovaCreateKeypairRequest(
        body=NovaCreateKeypairRequestBody(
            keypair=NovaCreateKeypairOption(name="qiuqi-ecs-key", public_key=public_key, type="ssh")
        )
    )
)
print("keypair ok")

# 4. EIP
eip = eip_client.create_publicip(
    CreatePublicipRequest(
        body=CreatePublicipRequestBody(
            publicip=CreatePublicipOption(type="5_bgp"),
            bandwidth=CreatePublicipBandwidthOption(
                name="qiuqi-bw", size=1, share_type="PER", charge_mode="traffic"
            ),
        )
    )
).publicip
print("eip", eip.id, eip.public_ip)
for _ in range(60):
    if eip.id:
        break
    time.sleep(2)

# 5. ECS
server = ecs_client.create_servers(
    CreateServersRequest(
        body=CreateServersRequestBody(
            server=PostPaidServer(
                name="qiuqi-web",
                image_ref=IMAGE_ID,
                flavor_ref="s6.small.1",
                availability_zone=AZ,
                vpcid=vpc.id,
                nics=[PostPaidServerNic(subnet_id=subnet.id)],
                security_groups=[PostPaidServerSecurityGroup(id=sg.id)],
                key_name="qiuqi-ecs-key",
                root_volume=PostPaidServerRootVolume(volumetype="SATA", size=40),
                publicip=PostPaidServerPublicip(id=eip.id, delete_on_termination=False),
                count=1,
            )
        )
    )
).servers[0]
print("server", server.id, server.name, "creating")
server = wait_server(server.id)
print("server ACTIVE", server.id)
port_id = None
for entries in (server.addresses or {}).values():
    for entry in entries:
        if entry.get("OS-EXT-IPS:port_id"):
            port_id = entry["OS-EXT-IPS:port_id"]
            break
if port_id:
    eip_client.update_publicip(
        __import__("huaweicloudsdkeip.v2", fromlist=["UpdatePublicipRequest"]).UpdatePublicipRequest(
            publicip_id=eip.id,
            body=__import__("huaweicloudsdkeip.v2", fromlist=["UpdatePublicipRequestBody"]).UpdatePublicipRequestBody(
                publicip=__import__("huaweicloudsdkeip.v2", fromlist=["UpdatePublicipOption"]).UpdatePublicipOption(port_id=port_id)
            ),
        )
    )
    print("eip bound", port_id)

RESULT_PATH.write_text(
    json.dumps(
        {
            "region": REGION,
            "vpc_id": vpc.id,
            "subnet_id": subnet.id,
            "security_group_id": sg.id,
            "eip_id": eip.id,
            "public_ip": eip.public_ip,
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
print("PUBLIC_IP", eip.public_ip)
