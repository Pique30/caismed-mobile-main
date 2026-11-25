import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { A11yProvider } from './src/context/A11y';
import { AuthProvider } from './src/context/Auth';
import { FeedbackProvider } from './src/context/Feedback';
import Navegacao from './src/navigation';

export default function App() {
  return (
    <SafeAreaProvider>
      <A11yProvider>
        <FeedbackProvider>
          <AuthProvider>
            <StatusBar style="light" />
            <Navegacao />
          </AuthProvider>
        </FeedbackProvider>
      </A11yProvider>
    </SafeAreaProvider>
  );
}
