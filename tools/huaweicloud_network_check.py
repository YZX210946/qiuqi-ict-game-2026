from __future__ import annotations

from pathlib import Path

from huaweicloudsdkcore.auth.credentials import BasicCredentials
from huaweicloudsdkecs.v2 import EcsClient, ListFlavorsRequest, NovaListKeypairsRequest
from huaweicloudsdkecs.v2.region.ecs_region import EcsRegion
from huaweicloudsdkvpc.v2 import VpcClient, ListSecurityGroupsRequest, ListSubnetsRequest, ListVpcsRequest
from huaweicloudsdkvpc.v2.region.vpc_region import VpcRegion
from huaweicloudsdkeip.v2 import EipClient, ListPublicipsRequest
from huaweicloudsdkeip.v2.region.eip_region import EipRegion

env = {}
for line in Path(r"D:\Develop\ICT创新赛\.deploy\huaweicloud.env").read_text(encoding="utf-8").splitlines():
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        env[k.strip()] = v.strip()
region = env["HUAWEI_REGION"]
creds = BasicCredentials(env["HUAWEI_AK"], env["HUAWEI_SK"])

vpc = VpcClient.new_builder().with_credentials(creds).with_region(VpcRegion.value_of(region)).build()
for name, call in [
    ("vpcs", lambda: vpc.list_vpcs(ListVpcsRequest())),
    ("subnets", lambda: vpc.list_subnets(ListSubnetsRequest())),
    ("security_groups", lambda: vpc.list_security_groups(ListSecurityGroupsRequest())),
]:
    try:
        r = call()
        print(name, r)
        for item in (getattr(r, name, None) or []):
            print(" ", item.id, getattr(item, "name", None), getattr(item, "cidr", None))
    except Exception as exc:  # noqa: BLE001
        print(name, "ERR", type(exc).__name__, str(exc)[:400])

ecs = EcsClient.new_builder().with_credentials(creds).with_region(EcsRegion.value_of(region)).build()
try:
    r = ecs.list_keypairs(NovaListKeypairsRequest())
    print("keypairs", r)
except Exception as exc:  # noqa: BLE001
    print("keypairs ERR", type(exc).__name__, str(exc)[:400])

try:
    r = ecs.list_flavors(ListFlavorsRequest())
    print("flavors", r)
    for f in (r.flavors or [])[:15]:
        print(" ", f.id, f.name, f.vcpus, f.ram)
except Exception as exc:  # noqa: BLE001
    print("flavors ERR", type(exc).__name__, str(exc)[:400])

eip = EipClient.new_builder().with_credentials(creds).with_region(EipRegion.value_of(region)).build()
try:
    r = eip.list_publicips(ListPublicipsRequest())
    print("eips", r)
except Exception as exc:  # noqa: BLE001
    print("eips ERR", type(exc).__name__, str(exc)[:400])
