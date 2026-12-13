from __future__ import annotations

from pathlib import Path

from huaweicloudsdkcore.auth.credentials import BasicCredentials
from huaweicloudsdkecs.v2 import EcsClient, ListFlavorsRequest, NovaListKeypairsRequest
from huaweicloudsdkecs.v2.region.ecs_region import EcsRegion
from huaweicloudsdkvpc.v2 import VpcClient, ListSecurityGroupsRequest, ListSubnetsRequest, ListVpcsRequest
from huaweicloudsdkvpc.v2.region.vpc_region import VpcRegion

env = {}
for line in Path(r"D:\Develop\ICT创新赛\.deploy\huaweicloud.env").read_text(encoding="utf-8").splitlines():
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        env[k.strip()] = v.strip()
region = env["HUAWEI_REGION"]
creds = BasicCredentials(env["HUAWEI_AK"], env["HUAWEI_SK"])
vpc = VpcClient.new_builder().with_credentials(creds).with_region(VpcRegion.value_of(region)).build()
for name, req in [
    ("vpc", ListVpcsRequest()),
    ("subnet", ListSubnetsRequest()),
    ("sg", ListSecurityGroupsRequest()),
]:
    try:
        response = vpc.list_vpcs(req) if name == "vpc" else (vpc.list_subnets(req) if name == "subnet" else vpc.list_security_groups(req))
        items = getattr(response, "vpcs", None) or getattr(response, "subnets", None) or getattr(response, "security_groups", None) or []
        print(name, "count", len(items))
        for item in items:
            print(" ", item.id, getattr(item, "name", ""), getattr(item, "cidr", ""))
    except Exception as exc:  # noqa: BLE001
        print(name, "ERR", type(exc).__name__, str(exc)[:250])

ecs = EcsClient.new_builder().with_credentials(creds).with_region(EcsRegion.value_of(region)).build()
try:
    response = ecs.nova_list_keypairs(NovaListKeypairsRequest())
    print("keypairs", len(response.keypairs or []))
    for item in response.keypairs or []:
        print(" ", item.name)
except Exception as exc:  # noqa: BLE001
    print("keypairs ERR", type(exc).__name__, str(exc)[:250])

# 只列出 1–2 核小规格
try:
    response = ecs.list_flavors(ListFlavorsRequest())
    print("flavors", len(response.flavors or []))
    for item in response.flavors or []:
        if str(item.vcpus) in ("1", "2") and item.ram in (1024, 2048, 4096):
            print(" ", item.id, item.vcpus, item.ram)
except Exception as exc:  # noqa: BLE001
    print("flavors ERR", type(exc).__name__, str(exc)[:250])
