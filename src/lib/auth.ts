import * as WebBrowser from 'expo-web-browser';
import { useAuthRequest, makeRedirectUri } from 'expo-auth-session';
import { ResponseType } from 'expo-auth-session';
import { Platform } from 'react-native';

WebBrowser.maybeCompleteAuthSession();

const googleDiscovery = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
  revocationEndpoint: 'https://oauth2.googleapis.com/revoke',
};

export function useGoogleAuth() {
  const clientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID;
  const [request, response, promptAsync] = useAuthRequest(
    {
      clientId: clientId ?? 'not-configured',
      responseType: ResponseType.Token,
      scopes: ['openid', 'profile', 'email'],
      redirectUri: makeRedirectUri({ scheme: 'selfcare', path: 'oauthredirect' }),
    },
    googleDiscovery,
  );

  return {
    configured: Boolean(clientId),
    available: Boolean(request) && (Platform.OS === 'web' || Boolean(clientId)),
    response,
    signIn: () => promptAsync(),
  };
}
