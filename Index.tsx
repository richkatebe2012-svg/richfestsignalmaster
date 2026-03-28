
import React from 'react';
import AppLayout from '@/components/AppLayout';
import { AppProvider } from '@/contexts/AppContext';
import { SignalAlertProvider } from '@/contexts/SignalAlertContext';
import { MarketClockProvider } from '@/contexts/MarketClockContext';
import { PlatformProvider } from '@/contexts/PlatformContext';

const Index: React.FC = () => {
  return (
    <AppProvider>
      <SignalAlertProvider>
        <MarketClockProvider>
          <PlatformProvider>
            <AppLayout />
          </PlatformProvider>
        </MarketClockProvider>
      </SignalAlertProvider>
    </AppProvider>
  );
};

export default Index;
