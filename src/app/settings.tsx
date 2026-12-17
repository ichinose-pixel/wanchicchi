import * as Application from "expo-application";
import Constants from "expo-constants";
import { router } from "expo-router";
import { useState } from "react";
import { Linking, Platform, Text, TextInput, View } from "react-native";
import { Card, Row, Screen, SectionTitle, s } from "../components/Screen";
import { Button } from "../components/ui";
import { rename, setGrowthPaused, skipTime } from "../lib/game";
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
          </Card>
        </>
      ) : null}

      <SectionTitle>アプリ</SectionTitle>
      <Card>
        {canNotify ? (
          <Row first title="お世話のお知らせ" body="おなかがすいたときや記念日にお知らせします。夜（21時〜8時）は鳴らしません" value={settings.notify} onValueChange={toggleNotify} />
        ) : null}
        <Row first={!canNotify} title="振動" body="お世話をしたときに、軽く振動します" value={settings.haptics} onValueChange={(v) => update({ haptics: v })} />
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

      {__DEV__ && pet ? (
        <>
          <SectionTitle>開発用（製品版には出ません）</SectionTitle>
          <Card>
            <View style={{ flexDirection: "row", gap: 10, paddingVertical: 12 }}>
              <Button kind="ghost" label="+6時間" style={{ flex: 1 }} onPress={() => setPet((p) => skipTime(p, 6))} />
              <Button kind="ghost" label="+3日" style={{ flex: 1 }} onPress={() => setPet((p) => skipTime(p, 72))} />
            </View>
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
