#!/usr/bin/env python3
"""EAS の iOS 配布用証明書・プロビジョニングプロファイルを、CI で対話なしに用意する。

`eas build --non-interactive` は、EAS にまだ配布用証明書がないと
「Credentials are not set up. Run this command again in interactive mode.」で止まる
（API キーの権限に関係なく、非対話モードでは証明書を作らない作り）。

そこで、対話モードの `eas credentials:configure-build` を疑似端末（PTY）で動かし、
決まった確認（「新しく作りますか」「再利用しますか」）にだけ yes と答える。
それ以外の質問が出たら、勝手に答えずに止める（何を聞かれたかはログに出す）。
証明書がすでにあるときは質問が出ずに終わるので、毎回実行してよい。

使い方: python3 eas_ios_credentials.py <コマンド...>
例:     python3 eas_ios_credentials.py npx --yes eas-cli@28.5.0 credentials:configure-build -p ios -e production
"""

from __future__ import annotations

import os
import pty
import re
import select
import signal
import sys
import time

# yes と答えてよい質問（eas-cli 28.5.0 の文言）
ALLOWED = [
    re.compile(r"Generate a new Apple Distribution Certificate\?"),
    re.compile(r"Generate a new Apple Provisioning Profile\?"),
    re.compile(r"Reuse this distribution certificate\?"),
    re.compile(r"Would you like to reuse the original profile\?"),
]

ANSI = re.compile(r"\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b[@-_]")
# prompts ライブラリが質問を出しているときの印（「? 質問 › (Y/n)」）
PROMPT_MARK = "›"
IDLE_SECONDS = 1.5  # 出力が止まってから質問とみなすまで
TOTAL_TIMEOUT = 20 * 60
MAX_ANSWERS = 10


def main(argv: list[str]) -> int:
    if not argv:
        print("usage: eas_ios_credentials.py <command...>", file=sys.stderr)
        return 2

    pid, fd = pty.fork()
    if pid == 0:
        os.environ.setdefault("TERM", "xterm")
        try:
            os.execvp(argv[0], argv)
        finally:
            os._exit(127)

    started = time.monotonic()
    last_output = time.monotonic()
    pending = ""  # 最後に答えてからの出力（色などの制御文字を除いたもの）
    answers = 0
    failure: str | None = None

    while True:
        if time.monotonic() - started > TOTAL_TIMEOUT:
            failure = "時間切れ（20分）"
            break
        ready, _, _ = select.select([fd], [], [], 0.25)
        if ready:
            try:
                data = os.read(fd, 4096)
            except OSError:
                data = b""
            if not data:
                break  # 子プロセスが終わった
            sys.stdout.buffer.write(data)
            sys.stdout.flush()
            pending += ANSI.sub("", data.decode("utf-8", "replace"))
            pending = pending[-8000:]
            last_output = time.monotonic()
            continue

        # 出力が止まっていて、質問が出ているか
        if PROMPT_MARK not in pending or time.monotonic() - last_output < IDLE_SECONDS:
            continue
        # 質問は「? 」で始まる行から、› の手前まで（複数行のこともある）
        lines = pending[: pending.rfind(PROMPT_MARK)].splitlines()
        starts = [i for i, line in enumerate(lines) if line.lstrip().startswith("?")]
        question = " ".join(l.strip() for l in lines[starts[-1] if starts else -1 :])
        if any(p.search(question) for p in ALLOWED) and answers < MAX_ANSWERS:
            answers += 1
            print(f"\n[eas_ios_credentials] yes と答えます: {question.lstrip('?').strip()}", flush=True)
            os.write(fd, b"y")
            pending = ""
            continue
        failure = f"想定していない質問で止めました: {question.lstrip('?').strip()}"
        break

    if failure:
        try:
            os.kill(pid, signal.SIGTERM)
        except ProcessLookupError:
            pass
    _, status = os.waitpid(pid, 0)
    code = os.waitstatus_to_exitcode(status)

    if failure:
        print(f"\n::error::{failure}", flush=True)
        return 1
    if code != 0:
        print(f"\n::error::eas credentials:configure-build が失敗しました（終了コード {code}）", flush=True)
    return code


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
