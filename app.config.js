const GOOGLE_MAPS_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || '';

module.exports = {
  expo: {
    name: 'Ma Der Driver',
    slug: 'ma-der-driver',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/images/icon.png',
    scheme: 'mader-driver',
    userInterfaceStyle: 'automatic',
    ios: {
      bundleIdentifier: 'com.madertaxi.driver',
      supportsTablet: true,
      infoPlist: {
        NSLocationWhenInUseUsageDescription:
          'Ma Der Driver needs your location to match nearby rides and navigate to passengers.',
        NSLocationAlwaysAndWhenInUseUsageDescription:
          'Ma Der Driver tracks your location in the background to receive ride requests while on duty.',
        UIBackgroundModes: ['location', 'fetch', 'remote-notification', 'audio'],
        NSAppTransportSecurity: {
          NSAllowsArbitraryLoads: true,
          NSAllowsLocalNetworking: true,
        },
        UIApplicationSceneManifest: {
          UIApplicationSupportsMultipleScenes: false,
          UISceneConfigurations: {
            UIWindowSceneSessionRoleApplication: [
              {
                UISceneConfigurationName: 'Default Configuration',
                UISceneDelegateClassName: '$(PRODUCT_MODULE_NAME).SceneDelegate',
              },
            ],
          },
        },
      },
    },
    android: {
      package: 'com.madertaxi.driver',
      adaptiveIcon: {
        backgroundColor: '#E6F4FE',
      },
      permissions: [
        'ACCESS_FINE_LOCATION',
        'ACCESS_COARSE_LOCATION',
        'ACCESS_BACKGROUND_LOCATION',
        'FOREGROUND_SERVICE',
        'FOREGROUND_SERVICE_LOCATION',
        'POST_NOTIFICATIONS',
        'WAKE_LOCK',
      ],
    },
    web: {
      output: 'static',
    },
    plugins: [
      'expo-router',
      [
        'expo-location',
        {
          locationAlwaysAndWhenInUsePermission:
            'Ma Der Driver tracks your location in the background to receive ride requests while on duty.',
          isIosBackgroundLocationEnabled: true,
          isAndroidBackgroundLocationEnabled: true,
          isAndroidForegroundServiceEnabled: true,
        },
      ],
      'expo-notifications',
      [
        'expo-dev-client',
        {
          launchMode: 'most-recent',
          ios: {
            defaultLaunchURL: 'http://127.0.0.1:8082',
          },
          android: {
            defaultLaunchURL: 'http://10.0.2.2:8082',
          },
        },
      ],
      'expo-secure-store',
      'expo-audio',
      [
        'expo-image-picker',
        {
          photosPermission:
            'Allow Ma Der Driver to pick transfer receipt screenshots from your photo library for commission verification.',
        },
      ],
      [
        'react-native-maps',
        {
          iosGoogleMapsApiKey: GOOGLE_MAPS_API_KEY,
          androidGoogleMapsApiKey: GOOGLE_MAPS_API_KEY,
        },
      ],
      [
        'expo-splash-screen',
        {
          backgroundColor: '#208AEF',
        },
      ],
    ],
    experiments: {
      typedRoutes: true,
      reactCompiler: true,
    },
  },
};
