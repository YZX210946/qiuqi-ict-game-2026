import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { RouterProvider, useRouter } from './navigation/Router';
import { SoundProvider } from './lib/sound';
import { loadTutorialSeen, saveTutorialSeen } from './lib/recordStore';
import { useCohortSync } from './lib/cohort/useCohortSync';
import { RoundCommentOverlay } from './components/RoundCommentOverlay';
import { HomeScreen } from './screens/HomeScreen';
import { CampaignScreen } from './screens/CampaignScreen';
import { MoreScreen } from './screens/MoreScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { AnalysisScreen } from './screens/AnalysisScreen';
import { GameTutorialScreen } from './screens/GameTutorialScreen';
import { getGame } from './games';
import { colors } from './theme';

/** 页面切换时的轻微淡入上浮。 */
function FadeIn({ children }: { children: ReactNode }) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [progress]);

  return (
    <Animated.View
      style={[
        styles.fill,
        {
          opacity: progress,
          transform: [
            {
              translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

function GameHost({ gameId }: { gameId: string }) {
  const { goHome } = useRouter();
  const insets = useSafeAreaInsets();
  const game = getGame(gameId);
  const [showTutorial, setShowTutorial] = useState<boolean | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setShowTutorial(null);
    setHelpOpen(false);
    loadTutorialSeen(gameId).then((seen) => {
      if (active) setShowTutorial(!seen);
    });
    return () => {
      active = false;
    };
  }, [gameId]);

  if (!game) {
    return <MoreScreen />;
  }

  if (showTutorial === null) {
    return <View style={styles.loading} />;
  }

  if (showTutorial) {
    return (
      <GameTutorialScreen
        game={game}
        onFinish={() => {
          void saveTutorialSeen(game.id);
          setShowTutorial(false);
        }}
      />
    );
  }

  const GameScreen = game.Screen;
  return (
    <View style={styles.gameWrap}>
      <View style={[styles.gameContent, { paddingBottom: insets.bottom + 50 }]}>
        <GameScreen onExit={goHome} />
      </View>
      {helpOpen ? (
        <View style={styles.helpOverlay}>
          <GameTutorialScreen
            game={game}
            mode="help"
            onFinish={() => setHelpOpen(false)}
          />
        </View>
      ) : (
        <Pressable
          onPress={() => setHelpOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`查看${game.title}新手指引`}
          hitSlop={6}
          style={({ pressed }) => [
            styles.helpButton,
            { bottom: insets.bottom + 6 },
            pressed && styles.helpButtonPressed,
          ]}
        >
          <Text style={styles.helpButtonText}>?</Text>
        </Pressable>
      )}
    </View>
  );
}

function Routes() {
  const { route } = useRouter();

  switch (route.name) {
    case 'campaign':
      return (
        <FadeIn key="campaign">
          <CampaignScreen />
        </FadeIn>
      );
    case 'game':
      return (
        <FadeIn key={`game:${route.gameId}`}>
          <GameHost gameId={route.gameId} />
        </FadeIn>
      );
    case 'more':
      return (
        <FadeIn key="more">
          <MoreScreen />
        </FadeIn>
      );
    case 'settings':
      return (
        <FadeIn key="settings">
          <SettingsScreen />
        </FadeIn>
      );
    case 'analysis':
      return (
        <FadeIn key="analysis">
          <AnalysisScreen />
        </FadeIn>
      );
    case 'home':
    default:
      return (
        <FadeIn key="home">
          <HomeScreen />
        </FadeIn>
      );
  }
}

export default function App() {
  useCohortSync();

  // Web 端把页面固定住，避免在游戏里滑动时触发页面上下/左右移动。
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const html = document.documentElement;
    const body = document.body;
    const root = document.getElementById('root');
    const previous = {
      htmlOverflow: html.style.overflow,
      htmlOverscroll: html.style.overscrollBehavior,
      bodyOverflow: body.style.overflow,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyBottom: body.style.bottom,
      bodyWidth: body.style.width,
      bodyHeight: body.style.height,
      bodyOverscroll: body.style.overscrollBehavior,
      rootOverflow: root?.style.overflow ?? '',
      rootHeight: root?.style.height ?? '',
    };

    html.style.overflow = 'hidden';
    html.style.overscrollBehavior = 'none';
    body.style.overflow = 'hidden';
    body.style.position = 'fixed';
    body.style.top = '0';
    body.style.left = '0';
    body.style.right = '0';
    body.style.bottom = '0';
    body.style.width = '100%';
    body.style.height = '100%';
    body.style.overscrollBehavior = 'none';
    if (root) {
      root.style.overflow = 'hidden';
      root.style.height = '100%';
    }

    return () => {
      html.style.overflow = previous.htmlOverflow;
      html.style.overscrollBehavior = previous.htmlOverscroll;
      body.style.overflow = previous.bodyOverflow;
      body.style.position = previous.bodyPosition;
      body.style.top = previous.bodyTop;
      body.style.left = previous.bodyLeft;
      body.style.right = previous.bodyRight;
      body.style.bottom = previous.bodyBottom;
      body.style.width = previous.bodyWidth;
      body.style.height = previous.bodyHeight;
      body.style.overscrollBehavior = previous.bodyOverscroll;
      if (root) {
        root.style.overflow = previous.rootOverflow;
        root.style.height = previous.rootHeight;
      }
    };
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SoundProvider>
        <RouterProvider>
          <View style={styles.fill}>
            <Routes />
            <RoundCommentOverlay />
          </View>
        </RouterProvider>
      </SoundProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  loading: {
    flex: 1,
    backgroundColor: '#F7F4EE',
  },
  gameWrap: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  gameContent: {
    flex: 1,
  },
  helpButton: {
    position: 'absolute',
    right: 18,
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    shadowColor: '#8A7860',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 3,
    zIndex: 10,
  },
  helpButtonPressed: {
    opacity: 0.65,
  },
  helpButtonText: {
    fontSize: 17,
    lineHeight: 20,
    fontWeight: '600',
    color: colors.inkSoft,
  },
  helpOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: colors.bg,
    zIndex: 20,
  },
});
