import { Tabs } from 'expo-router';
import { useTheme } from '@/providers/ThemeProvider';
import { Icon, type IconName } from '@/components/Icon';
import { fonts } from '@/lib/theme';

const tab = (title: string, icon: IconName) => ({
  title,
  tabBarIcon: ({ color }: { color: unknown }) => <Icon name={icon} color={String(color)} size={22} />,
});

export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.border, height: 64, paddingTop: 6 },
        tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 11 },
        sceneStyle: { backgroundColor: colors.bg },
      }}>
      <Tabs.Screen name="index" options={tab('Hoy', 'home')} />
      <Tabs.Screen name="routines" options={tab('Rutinas', 'list')} />
      <Tabs.Screen name="progress" options={tab('Progreso', 'chart')} />
      <Tabs.Screen name="profile" options={tab('Perfil', 'user')} />
    </Tabs>
  );
}
