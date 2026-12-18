#!/usr/bin/env python3
"""store/metadata/<locale>/ の文言を、App Store Connect API で App Store Connect に送る。

Codemagic の App Store Connect 連携が渡す環境変数で認証する（値は表示しない）:
  APP_STORE_CONNECT_ISSUER_ID / APP_STORE_CONNECT_KEY_IDENTIFIER / APP_STORE_CONNECT_PRIVATE_KEY

使い方:
  python3 asc_metadata.py --bundle-id jp.ichinose.wanchicchi            # 確認だけ（何が変わるかを表示）
  python3 asc_metadata.py --bundle-id jp.ichinose.wanchicchi --apply    # 送る
  python3 asc_metadata.py --check                                       # ファイルの文字数などの確認だけ（通信なし）

ファイルがない・空・「【仮】」を含むものは送らない（いまの値をそのまま残す）。
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DIR = ROOT / "store" / "metadata"
PLACEHOLDER = "【仮】"
API_BASE = os.environ.get("ASC_API_BASE", "https://api.appstoreconnect.apple.com")


@dataclass(frozen=True)
class Field:
    file: str  # store/metadata/<locale>/ からのパス
    target: str  # app_info / version / beta_app / beta_build
    attribute: str  # App Store Connect API の属性名
    label: str
    max_len: int
    min_len: int = 0
    url: bool = False
    single_line: bool = False


FIELDS = [
    Field("name.txt", "app_info", "name", "App 名", 30, 2, single_line=True),
    Field("subtitle.txt", "app_info", "subtitle", "サブタイトル", 30, single_line=True),
    Field("privacy_policy_url.txt", "app_info", "privacyPolicyUrl", "プライバシーポリシーURL", 255, url=True),
    Field("promotional_text.txt", "version", "promotionalText", "プロモーション用テキスト", 170),
    Field("description.txt", "version", "description", "概要", 4000, 10),
    Field("keywords.txt", "version", "keywords", "キーワード", 100, single_line=True),
    Field("support_url.txt", "version", "supportUrl", "サポートURL", 255, url=True),
    Field("marketing_url.txt", "version", "marketingUrl", "マーケティングURL", 255, url=True),
    Field("whats_new.txt", "version", "whatsNew", "このバージョンの新機能", 4000),
    Field("testflight/beta_description.txt", "beta_app", "description", "TestFlight: ベータ版App の説明", 4000),
    Field("testflight/test_notes.txt", "beta_build", "whatsNew", "TestFlight: テスト内容（最新のビルド）", 4000),
]

# 文言を変えられる状態
EDITABLE_STATES = {"PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED", "METADATA_REJECTED", "INVALID_BINARY"}
# 配信中（プロモーション用テキストだけは配信中でも変えられる）
LIVE_STATES = {"READY_FOR_SALE", "READY_FOR_DISTRIBUTION"}


class MetadataError(Exception):
    pass


# ---------- ファイルの読み込みと確認 ----------

def load(locale_dir: Path) -> tuple[dict[Field, str], list[str], list[str]]:
    """送る値・送らない理由・誤りを返す。"""
    values: dict[Field, str] = {}
    skipped: list[str] = []
    errors: list[str] = []
    for f in FIELDS:
        path = locale_dir / f.file
        if not path.exists():
            skipped.append(f"{f.label}: ファイルなし（{f.file}）")
            continue
        text = path.read_text(encoding="utf-8").replace("\r\n", "\n").strip()
        if not text:
            skipped.append(f"{f.label}: 空")
            continue
        if PLACEHOLDER in text:
            skipped.append(f"{f.label}: {PLACEHOLDER}のため送らない")
            continue
        if f.single_line and "\n" in text:
            errors.append(f"{f.label}: 1行で書いてください（{f.file}）")
        if f.url and not text.startswith("https://"):
            errors.append(f"{f.label}: https:// で始まるURLにしてください（{f.file}）")
        n = len(text)
        if n > f.max_len or n < f.min_len:
            errors.append(f"{f.label}: {n}文字（{f.min_len}〜{f.max_len}文字にしてください。{f.file}）")
        values[f] = text
    return values, skipped, errors


# ---------- App Store Connect API ----------

class Client:
    def __init__(self) -> None:
        missing = [k for k in ("APP_STORE_CONNECT_ISSUER_ID", "APP_STORE_CONNECT_KEY_IDENTIFIER", "APP_STORE_CONNECT_PRIVATE_KEY") if not os.environ.get(k)]
        if missing:
            raise MetadataError(
                "App Store Connect の認証情報がありません（" + ", ".join(missing) + "）。"
                "codemagic.yaml の integrations: app_store_connect を確認してください"
            )
        self._issuer = os.environ["APP_STORE_CONNECT_ISSUER_ID"]
        self._key_id = os.environ["APP_STORE_CONNECT_KEY_IDENTIFIER"]
        self._key = os.environ["APP_STORE_CONNECT_PRIVATE_KEY"].replace("\\n", "\n")
        self._token = ""
        self._token_exp = 0.0

    def _auth(self) -> str:
        if time.time() > self._token_exp - 60:
            import jwt  # PyJWT（codemagic.yaml で入れる）

            now = int(time.time())
            exp = now + 15 * 60
            self._token = jwt.encode(
                {"iss": self._issuer, "iat": now, "exp": exp, "aud": "appstoreconnect-v1"},
                self._key,
                algorithm="ES256",
                headers={"kid": self._key_id, "typ": "JWT"},
            )
            self._token_exp = exp
        return self._token

    def request(self, method: str, path: str, params: dict | None = None, body: dict | None = None) -> dict:
        url = API_BASE + path
        if params:
            url += "?" + urllib.parse.urlencode(params)
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(url, data=data, method=method)
        req.add_header("Authorization", "Bearer " + self._auth())
        if data is not None:
            req.add_header("Content-Type", "application/json")
        try:
            with urllib.request.urlopen(req, timeout=60) as res:
                raw = res.read()
        except urllib.error.HTTPError as e:
            detail = e.read().decode("utf-8", "replace")
            try:
                errs = json.loads(detail).get("errors", [])
                detail = " / ".join(f"{x.get('title', '')}: {x.get('detail', '')}" for x in errs) or detail
            except ValueError:
                pass
            raise MetadataError(f"{method} {path} が失敗しました（HTTP {e.code}）: {detail}") from None
        return json.loads(raw) if raw else {}

    def get_all(self, path: str, params: dict | None = None) -> list[dict]:
        return self.request("GET", path, {**(params or {}), "limit": 200}).get("data", [])


def state_of(resource: dict, *names: str) -> str:
    attrs = resource.get("attributes", {})
    for n in names:
        if attrs.get(n):
            return attrs[n]
    return ""


@dataclass
class Target:
    """文言を入れる先（ロケールごとのリソース）。"""
    label: str
    loc_type: str  # PATCH / POST に使う type
    parent_rel: str  # POST のときの親の関係名
    parent_type: str
    parent_id: str
    localization: dict | None  # 既存のロケールのリソース（なければ None）
    allowed: set[str] | None = None  # この属性だけ送れる（None なら全部）


def find_targets(client: Client, bundle_id: str, locale: str, needed: set[str], log) -> dict[str, Target | None]:
    apps = client.get_all("/v1/apps", {"filter[bundleId]": bundle_id})
    apps = [a for a in apps if a.get("attributes", {}).get("bundleId") == bundle_id]
    if not apps:
        raise MetadataError(f"App Store Connect に {bundle_id} のアプリがありません。先に新規 App を作ってください")
    app_id = apps[0]["id"]
    targets: dict[str, Target | None] = {}

    def loc_of(path: str) -> dict | None:
        return next((x for x in client.get_all(path) if x["attributes"].get("locale") == locale), None)

    if "app_info" in needed:
        infos = client.get_all(f"/v1/apps/{app_id}/appInfos")
        info = next((i for i in infos if state_of(i, "state", "appStoreState") in EDITABLE_STATES), None)
        if info:
            targets["app_info"] = Target("App 情報", "appInfoLocalizations", "appInfo", "appInfos", info["id"],
                                         loc_of(f"/v1/appInfos/{info['id']}/appInfoLocalizations"))
        else:
            log("App 情報（App 名・サブタイトル・プライバシーポリシーURL）: 編集できる状態のものがないため送りません（審査中など）")
            targets["app_info"] = None

    if "version" in needed:
        versions = client.get_all(f"/v1/apps/{app_id}/appStoreVersions", {"filter[platform]": "IOS"})
        editable = next((v for v in versions if state_of(v, "appVersionState", "appStoreState") in EDITABLE_STATES), None)
        live = next((v for v in versions if state_of(v, "appVersionState", "appStoreState") in LIVE_STATES), None)
        if editable:
            v = editable
            targets["version"] = Target(f"バージョン {v['attributes'].get('versionString')}", "appStoreVersionLocalizations",
                                        "appStoreVersion", "appStoreVersions", v["id"],
                                        loc_of(f"/v1/appStoreVersions/{v['id']}/appStoreVersionLocalizations"))
        elif live:
            v = live
            log(f"編集中のバージョンがないため、配信中のバージョン {v['attributes'].get('versionString')} にはプロモーション用テキストだけ送ります")
            targets["version"] = Target(f"バージョン {v['attributes'].get('versionString')}（配信中）", "appStoreVersionLocalizations",
                                        "appStoreVersion", "appStoreVersions", v["id"],
                                        loc_of(f"/v1/appStoreVersions/{v['id']}/appStoreVersionLocalizations"),
                                        allowed={"promotionalText"})
        else:
            log("バージョンの文言: 編集できるバージョンがないため送りません（審査中など）")
            targets["version"] = None

    if "beta_app" in needed:
        targets["beta_app"] = Target("TestFlight のApp 情報", "betaAppLocalizations", "app", "apps", app_id,
                                     loc_of(f"/v1/apps/{app_id}/betaAppLocalizations"))

    if "beta_build" in needed:
        builds = client.request("GET", "/v1/builds", {
            "filter[app]": app_id, "filter[processingState]": "VALID", "sort": "-uploadedDate", "limit": 1,
        }).get("data", [])
        if builds:
            b = builds[0]
            targets["beta_build"] = Target(f"ビルド {b['attributes'].get('version')}", "betaBuildLocalizations", "build", "builds",
                                           b["id"], loc_of(f"/v1/builds/{b['id']}/betaBuildLocalizations"))
        else:
            log("TestFlight のテスト内容: 処理が終わったビルドがまだないため送りません")
            targets["beta_build"] = None
    return targets


def run(locale_dir: Path, locale: str, bundle_id: str, apply: bool, client: Client | None = None, log=print) -> int:
    values, skipped, errors = load(locale_dir)
    for s in skipped:
        log(f"  - {s}")
    if errors:
        for e in errors:
            log(f"エラー: {e}")
        return 1
    if not values:
        log("送る文言がありません（すべて空か【仮】です）")
        return 0

    client = client or Client()
    targets = find_targets(client, bundle_id, locale, {f.target for f in values}, log)
    changed = 0
    for key, target in targets.items():
        if target is None:
            continue
        current = (target.localization or {}).get("attributes", {})
        attrs: dict[str, str] = {}
        for f, text in values.items():
            if f.target != key:
                continue
            if target.allowed is not None and f.attribute not in target.allowed:
                continue
            if (current.get(f.attribute) or "").strip() == text:
                log(f"  = {f.label}: 変更なし")
                continue
            preview = text.replace("\n", "⏎")
            log(f"  * {f.label}: 変更あり → {preview if len(preview) <= 80 else preview[:80] + '…'}")
            attrs[f.attribute] = text
        if not attrs:
            continue
        changed += len(attrs)
        if not apply:
            continue
        if target.localization:
            client.request("PATCH", f"/v1/{target.loc_type}/{target.localization['id']}", body={
                "data": {"type": target.loc_type, "id": target.localization["id"], "attributes": attrs}})
        else:
            client.request("POST", f"/v1/{target.loc_type}", body={"data": {
                "type": target.loc_type, "attributes": {"locale": locale, **attrs},
                "relationships": {target.parent_rel: {"data": {"type": target.parent_type, "id": target.parent_id}}}}})
        log(f"{target.label}: {len(attrs)}項目を送りました")

    if changed == 0:
        log("App Store Connect の内容はすでにファイルと同じです")
    elif not apply:
        log(f"確認だけ行いました（{changed}項目が変わります）。送るときは apply を true にして実行してください")
    return 0


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--bundle-id")
    p.add_argument("--locale", default="ja")
    p.add_argument("--dir", type=Path, default=DEFAULT_DIR)
    p.add_argument("--apply", action="store_true", help="実際に送る（指定しなければ確認だけ）")
    p.add_argument("--check", action="store_true", help="ファイルの確認だけ（通信しない）")
    a = p.parse_args(argv)
    locale_dir = a.dir / a.locale
    if a.check:
        _, skipped, errors = load(locale_dir)
        for s in skipped:
            print(f"  - {s}")
        for e in errors:
            print(f"エラー: {e}")
        return 1 if errors else 0
    if not a.bundle_id:
        p.error("--bundle-id が必要です")
    try:
        return run(locale_dir, a.locale, a.bundle_id, a.apply)
    except MetadataError as e:
        print(f"エラー: {e}")
        return 1


if __name__ == "__main__":
    sys.exit(main())
