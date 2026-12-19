import * as Application from "expo-application";
import Constants from "expo-constants";
import { router } from "expo-router";
import { useState } from "react";
import { Linking, Platform, Text, TextInput, View } from "react-native";
import { Card, Row, Screen, SectionTitle, s } from "../components/Screen";
import { Button } from "../components/ui";
import { nextStage, rename, setGrowthPaused, skipTime, skipToNextStage, STAGES } from "../lib/game";
import { EVAL_STEPS, nextEvalStep } from "../lib/evaluation";
import { APP_CONFIG } from "../lib/config";
import { cancelReminders, requestPermission } from "../lib/notify";
import { clearSettings, useSettings } from "../lib/settings";
import { clearPhotos } from "../lib/photos";
import { usePet } from "../lib/store";
import { C } from "../lib/theme";

export default function Settings() {
  const { pet, setPet } = usePet();
  const { settings, update } = useSettings();
  const [name, setName] = useState(pet?.name ?? "");
  const [notice, setNotice] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmEval, setConfirmEval] = useState(false);

  const version = `${Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? "-"}${Application.nativeBuildVersion ? ` (${Application.nativeBuildVersion})` : ""}`;
  const canNotify = Platform.OS !== "web";

  const toggleNotify = async (on: boolean) => {
    setNotice("");
    if (!on) return update({ notify: false, notifyAsked: true });
    const granted = await requestPermission().catch(() => false);
    update({ notify: granted, notifyAsked: true });
    if (!granted) setNotice("通知が許可されていません。端末の設定アプリで「わんちっち」の通知をオンにしてください。");
  };

  const contact = () => {
    const url = APP_CONFIG.supportEmail ? `mailto:${APP_CONFIG.supportEmail}?subject=${encodeURIComponent("わんちっち お問い合わせ")}&body=${encodeURIComponent(`\n\n---\nバージョン: ${version}\nOS: ${Platform.OS} ${Platform.Version}`)}` : APP_CONFIG.supportUrl;
    if (url) Linking.openURL(url).catch(() => setNotice("メールアプリを開けませんでした。"));
  };

  const reset = async () => {
    await cancelReminders().catch(() => {});
    await clearSettings().catch(() => {});
    await clearPhotos().catch(() => {});
    setPet(null);
    router.dismissAll?.();
    router.replace("/");
  };

  return (
    <Screen title="せってい">
      {pet ? (
        <>
          <SectionTitle>{`${pet.name}のこと`}</SectionTitle>
          <Card>
            <View style={[{ paddingVertical: 12, gap: 8 }]}>
              <Text style={s.rowH}>なまえ</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  maxLength={12}
                  accessibilityLabel="なまえ"
                  style={{ flex: 1, minWidth: 0, width: 0, minHeight: 48, borderRadius: 12, borderWidth: 2, borderColor: C.line, paddingHorizontal: 12, fontSize: 17, color: C.ink }}
                />
                <Button label="変える" kind="ghost" disabled={!name.trim() || name.trim() === pet.name} onPress={() => setPet((p) => rename(p, name))} style={{ minHeight: 48, paddingHorizontal: 18 }} />
              </View>
            </View>
            <Row title="成長をとめる" body="オンにすると、いまの姿のまま暮らせます" value={pet.growthPaused} onValueChange={(v) => setPet((p) => setGrowthPaused(p, v))} />
            {pet.custom?.status === "done" ? (
              <Row title="写真から作った3Dモデル" body="オフにすると、写真の毛色にぬった犬種のモデルで見せます" value={pet.custom.use} onValueChange={(v) => setPet((p) => (p.custom ? { ...p, custom: { ...p.custom, use: v } } : p))} />
            ) : null}
          </Card>
        </>
      ) : null}

      <SectionTitle>アプリ</SectionTitle>
      <Card>
        {canNotify ? (
          <Row first title="お世話のお知らせ" body="おなかがすいたときや記念日にお知らせします。夜（21時〜8時）は鳴らしません" value={settings.notify} onValueChange={toggleNotify} />
        ) : null}
        <Row first={!canNotify} title="振動" body="お世話をしたときに、軽く振動します" value={settings.haptics} onValueChange={(v) => update({ haptics: v })} />
        <Row title="音楽" body="おへやで流れるオルゴールの曲。消音モード（マナーモード）では鳴りません" value={settings.music} onValueChange={(v) => update({ music: v })} />
        <Row title="効果音" body="なでたり、お世話をしたときの音" value={settings.sound} onValueChange={(v) => update({ sound: v })} />
        <Row title="使い方をもう一度見る" onPress={() => {
          update({ tutorialDone: false });
          router.back();
        }} />
      </Card>
      {notice ? (
        <View style={{ gap: 8 }}>
          <Text style={[s.p, { color: C.accentDark }]}>{notice}</Text>
          {canNotify ? <Button kind="ghost" label="設定アプリを開く" onPress={() => Linking.openSettings().catch(() => {})} /> : null}
        </View>
      ) : null}

      <SectionTitle>サポート</SectionTitle>
      <Card>
        <Row first title="お問い合わせ" onPress={APP_CONFIG.supportEmail || APP_CONFIG.supportUrl ? contact : undefined} right={APP_CONFIG.supportEmail || APP_CONFIG.supportUrl ? undefined : "準備中"} />
        <Row title="利用規約" onPress={() => router.push("/legal/terms")} />
        <Row title="プライバシーポリシー" onPress={() => router.push("/legal/privacy")} />
        <Row title="ライセンス" onPress={() => router.push("/legal/licenses")} />
        <Row title="バージョン" right={version} />
      </Card>

      {pet ? (
        <>
          <SectionTitle>データ</SectionTitle>
          <Card>
            <View style={{ paddingVertical: 12, gap: 10 }}>
              {confirmReset ? (
                <>
                  <Text style={s.rowH}>{pet.name}との記録をすべて消して、最初からやり直しますか？ 消したデータはもとに戻せません。</Text>
                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <Button kind="ghost" label="やめる" style={{ flex: 1 }} onPress={() => setConfirmReset(false)} />
                    <Button label="消す" style={{ flex: 1, backgroundColor: C.accentDark }} onPress={reset} />
                  </View>
                </>
              ) : (
                <Button kind="ghost" label="データを消して最初から" onPress={() => setConfirmReset(true)} />
              )}
            </View>
          </Card>
        </>
      ) : null}

      {(APP_CONFIG.evalMode || __DEV__) && pet ? (
        <>
          <SectionTitle>評価用（製品版には出ません）</SectionTitle>
          <Card>
            <View style={{ paddingVertical: 12, gap: 4 }}>
              <Text style={s.rowB}>この順番で通して触ると、約30分で「むかえる → おとなとの暮らし」まで体験できます。</Text>
              {EVAL_STEPS.map((st, i) => {
                const ok = st.done(pet);
                const now = i === nextEvalStep(pet);
                return (
                  <View key={st.title} style={{ flexDirection: "row", gap: 10, paddingVertical: 6, alignItems: "flex-start" }}>
                    <Text style={{ width: 24, fontSize: 16, fontWeight: "900", color: ok ? C.accent : now ? C.ink : "#CDB8A4" }}>{ok ? "✓" : `${i + 1}`}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.rowH, { fontSize: 15 }, now && { color: C.accent }]}>{st.title}{now ? "（いまここ）" : ""}</Text>
                      <Text style={[s.rowB, { fontSize: 13 }]}>{st.how}</Text>
                    </View>
                  </View>
                );
              })}
              <Text style={[s.rowB, { marginTop: 6 }]}>
                いま：{STAGES[pet.stage].label}
                {(() => {
                  const n = nextStage(pet);
                  return n ? `（「${n.label}」まで あと${n.days.toFixed(1)}日）` : "";
                })()}
              </Text>
            </View>
            <View style={{ flexDirection: "row", gap: 10, paddingBottom: 10 }}>
              <Button
                label="次の段階へ"
                style={{ flex: 1 }}
                disabled={pet.stage >= 3}
                onPress={() => {
                  setPet((p) => skipToNextStage(p));
                  // 変化を反映してから戻る（同時にすると、戻る画面の描き直しと重なって重くなる）
                  setTimeout(() => (router.canGoBack() ? router.back() : router.replace("/home")), 300);
                }}
              />
            </View>
            <View style={{ flexDirection: "row", gap: 10, paddingBottom: 10 }}>
              <Button kind="ghost" label="+6時間" style={{ flex: 1 }} onPress={() => setPet((p) => skipTime(p, 6))} />
              <Button kind="ghost" label="+1日" style={{ flex: 1 }} onPress={() => setPet((p) => skipTime(p, 24))} />
            </View>
            <View style={{ paddingBottom: 12 }}>
              {confirmEval ? (
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Button kind="ghost" label="やめる" style={{ flex: 1 }} onPress={() => setConfirmEval(false)} />
                  <Button label="消して最初から" style={{ flex: 1, backgroundColor: C.accentDark }} onPress={reset} />
                </View>
              ) : (
                <Button kind="ghost" label="最初からやりなおす" onPress={() => setConfirmEval(true)} />
              )}
            </View>
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
