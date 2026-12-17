import { Redirect, useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";
import { Card, Screen, s } from "../../components/Screen";
import { LICENSES } from "../../content/licenses.generated";
import { PRIVACY, TERMS } from "../../content/legal";
import { C } from "../../lib/theme";

export default function Legal() {
  const { doc } = useLocalSearchParams<{ doc: string }>();

  if (doc === "licenses") {
    return (
      <Screen title="ライセンス">
        <Text style={s.p}>わんちっちは、次のオープンソースソフトウェアを利用しています。開発者のみなさんに感謝します。</Text>
        <Card>
          {LICENSES.map((l, i) => (
            <View key={l.name} style={{ paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
              <Text style={{ fontSize: 14, fontWeight: "700", color: C.ink }}>
                {l.name} {l.version}
              </Text>
              <Text style={{ fontSize: 13, color: C.sub }}>{l.license}</Text>
            </View>
          ))}
        </Card>
      </Screen>
    );
  }

  const d = doc === "privacy" ? PRIVACY : doc === "terms" ? TERMS : null;
  if (!d) return <Redirect href="/" />;
  return (
    <Screen title={d.title}>
      {d.sections.map((x, i) => (
        <View key={i} style={{ gap: 4 }}>
          {x.h ? <Text style={{ fontSize: 16, fontWeight: "900", color: C.ink, marginTop: 6 }}>{x.h}</Text> : null}
          <Text style={s.p}>{x.body}</Text>
        </View>
      ))}
    </Screen>
  );
}
