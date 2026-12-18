import assert from "node:assert/strict";
import { test } from "node:test";
import { describeError, installCrashRecorder } from "../src/lib/crashLog";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { addCrashRecorder } = require("../plugins/withCrashRecorder");

test("例外を、文面とスタックの先頭の短い文にする", () => {
  const e = new TypeError("boom");
  const text = describeError(e, true);
  assert.match(text, /^\[fatal\] TypeError: boom/);
  assert.ok(text.split("\n").length <= 13);
  assert.equal(describeError("plain"), "plain");
});

test("グローバルハンドラは記録してから元の処理（RN の既定）を呼ぶ", () => {
  const calls: unknown[][] = [];
  let current = (error: unknown, isFatal?: boolean) => void calls.push([error, isFatal]);
  const utils = { getGlobalHandler: () => current, setGlobalHandler: (h: typeof current) => (current = h) };
  const origError = console.error;
  const logged: string[] = [];
  console.error = (m: string) => void logged.push(m);
  try {
    installCrashRecorder(utils);
    const err = new Error("from render loop");
    current(err, true);
    assert.deepEqual(calls, [[err, true]]);
    assert.match(logged[0], /\[wanchicchi-crash\] \[fatal\] Error: from render loop/);
  } finally {
    console.error = origError;
  }
});

test("AppDelegate.swift に例外の記録を一度だけ入れる", () => {
  const src = `internal import Expo
import React

@main
class AppDelegate: ExpoAppDelegate {
  public override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    let delegate = ReactNativeDelegate()
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }
}
`;
  const out = addCrashRecorder(src);
  assert.match(out, /^import Foundation\n/);
  assert.match(out, /-> Bool \{\n {4}installWanchicchiCrashRecorder\(\)/);
  assert.match(out, /NSSetUncaughtExceptionHandler/);
  assert.match(out, /last-native-crash\.txt/);
  assert.equal(addCrashRecorder(out), out);
  assert.throws(() => addCrashRecorder("class X {}"));
});
