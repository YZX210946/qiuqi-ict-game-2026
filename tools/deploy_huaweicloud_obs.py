"""把 dist 部署到华为云 OBS 静态网站。

凭据从 .deploy/huaweicloud.env 读取，不要把 AK/SK 写进代码或作品文档。
运行前先填写：
  HUAWEI_AK / HUAWEI_SK / HUAWEI_REGION / HUAWEI_OBS_BUCKET（可空）
"""

from __future__ import annotations

import argparse
import mimetypes
import os
import secrets
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_ENV = ROOT / ".deploy" / "huaweicloud.env"
DIST = ROOT / "dist"


def load_env(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key.strip()] = value.strip().strip('"').strip("'")
    return values


def fail(message: str) -> None:
    print(f"错误：{message}", file=sys.stderr)
    raise SystemExit(1)


def check_response(label: str, response) -> None:
    status = getattr(response, "status", 0)
    if status >= 300:
        code = getattr(response, "errorCode", "")
        message = getattr(response, "errorMessage", "")
        fail(f"{label}失败：HTTP {status} {code} {message}")


def main() -> None:
    parser = argparse.ArgumentParser(description="部署 dist 到华为云 OBS")
    parser.add_argument("--env", type=Path, default=DEFAULT_ENV)
    parser.add_argument("--check", action="store_true", help="只检查本地文件和 SDK，不连接华为云")
    args = parser.parse_args()

    if not DIST.is_dir() or not (DIST / "index.html").is_file():
        fail("dist 不存在或缺少 index.html，请先运行 Web 构建")

    env = load_env(args.env) if args.env.is_file() else {}
    ak = env.get("HUAWEI_AK", "")
    sk = env.get("HUAWEI_SK", "")
    region = env.get("HUAWEI_REGION", "cn-southwest-2")
    bucket = env.get("HUAWEI_OBS_BUCKET", "")
    endpoint = env.get("HUAWEI_OBS_ENDPOINT", f"obs.{region}.myhuaweicloud.com")

    if args.check:
        print(f"dist 文件数：{sum(1 for p in DIST.rglob('*') if p.is_file())}")
        print(f"区域：{region}")
        print(f"Endpoint：{endpoint}")
        print(f"桶：{bucket or '（未填写，部署时自动生成）'}")
        print(f"凭据：{'已填写' if ak and sk else '未填写'}")
        return

    if not ak or not sk:
        fail(
            "缺少 AK/SK。请把 .deploy/huaweicloud.env.example 复制为 "
            ".deploy/huaweicloud.env 并填写；AK/SK 只保存在本机。"
        )

    try:
        from obs import ObsClient
    except ImportError as exc:
        fail(f"缺少华为云 OBS SDK：{exc}。请先安装 esdk-obs-python。")

    if not bucket:
        bucket = f"qiuqi-web-{secrets.token_hex(3)}"
        print(f"未指定桶名，将创建：{bucket}")

    client = ObsClient(
        access_key_id=ak,
        secret_access_key=sk,
        server=endpoint,
        timeout=30,
        max_retry_count=3,
    )

    try:
        response = client.createBucket(bucket, location=region)
        if getattr(response, "status", 0) not in (200, 201, 409):
            check_response("创建桶", response)
        if getattr(response, "status", 0) == 409:
            print(f"桶已存在，继续使用：{bucket}")
        else:
            print(f"已创建桶：{bucket}")

        public_response = client.putBucketPublicAccessBlock(
            bucket,
            blockPublicAcls=False,
            ignorePublicAcls=False,
            blockPublicPolicy=False,
            restrictPublicBuckets=False,
        )
        if getattr(public_response, "status", 0) not in (200, 201, 204, 405):
            check_response("关闭公共访问拦截", public_response)
        check_response("设置桶公共读", client.setBucketAcl(bucket, aclControl="public-read"))
        check_response("配置静态网站", client.setBucketWebsite(
            bucket,
            {
                "indexDocument": {"suffix": "index.html"},
                "errorDocument": {"key": "index.html"},
            },
        ))
    except SystemExit:
        raise
    except Exception as exc:  # noqa: BLE001 - CLI 需要把 SDK 异常转成可读提示
        fail(f"OBS 配置失败：{exc}")

    uploaded = 0
    for path in sorted(p for p in DIST.rglob("*") if p.is_file()):
        key = path.relative_to(DIST).as_posix()
        content_type = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        try:
            response = client.putFile(
                bucket,
                key,
                str(path),
                headers={"Content-Type": content_type},
            )
            check_response(f"上传 {key}", response)
            check_response(
                f"设置 {key} 公共读",
                client.setObjectAcl(bucket, key, aclControl="public-read"),
            )
            uploaded += 1
        except SystemExit:
            raise
        except Exception as exc:  # noqa: BLE001
            fail(f"上传 {key} 失败：{exc}")

    client.close()
    website_url = f"https://{bucket}.obs-website.{region}.myhuaweicloud.com/"
    object_url = f"https://{bucket}.{endpoint}/index.html"
    print(f"\n部署完成，共上传 {uploaded} 个文件")
    print(f"静态网站地址：{website_url}")
    print(f"对象地址：{object_url}")


if __name__ == "__main__":
    main()
