import React, { useEffect } from 'react';
import { observer } from 'mobx-react-lite';
import quantum24hAutoTraderStore from './stores/Quantum24hAutoTraderStore';
import SessionConfigPanel from './components/SessionConfigPanel';
import MarketPowerBoard from './components/MarketPowerBoard';
import SafeZonesPanel from './components/SafeZonesPanel';
import DangerZonesPanel from './components/DangerZonesPanel';
import SignalEngine from './components/SignalEngine';
import HourlyTargetTracker from './components/HourlyTargetTracker';
import SessionTargetTracker from './components/SessionTargetTracker';
import AutoStakeCalculator from './components/AutoStakeCalculator';
import MartingaleSettings from './components/MartingaleSettings';
import LossProtectionPanel from './components/LossProtectionPanel';
import RecoveryMode from './components/RecoveryMode';
import LiveTradingConsole from './components/LiveTradingConsole';
import ActiveTradesPanel from './components/ActiveTradesPanel';
import PerformanceDashboard from './components/PerformanceDashboard';
import TransactionHistory from './components/TransactionHistory';
import AIInsightsPanel from './components/AIInsightsPanel';
import FooterStatusBar from './components/FooterStatusBar';
import './styles/quantum-24h.scss';

const Quantum24hAutoTrader = observer(() => {
    useEffect(() => {
        const update_interval = setInterval(() => {
            quantum24hAutoTraderStore.updateHourlyProgress();
        }, 1000);

        return () => clearInterval(update_interval);
    }, []);

    useEffect(() => {
        const generate_markets = () => {
            const markets = quantum24hAutoTraderStore.available_markets.map((market, idx) => ({
                market_name: market,
                power_score: Math.random() * 100,
                confidence: Math.random(),
                signal_strength: Math.random() * 100,
                safety_rating: Math.random() * 10,
                status: (
                    ['BEST_MARKET', 'GOOD', 'WEAK', 'DANGER'] as const
                )[Math.floor(Math.random() * 4)],
            }));
            quantum24hAutoTraderStore.updateMarketPowers(markets.sort((a, b) => b.power_score - a.power_score));
        };

        const market_interval = setInterval(generate_markets, 5000);
        return () => clearInterval(market_interval);
    }, []);

    return (
        <div className="quantum-24h-container">
            <div className="quantum-24h-header">
                <h1 className="quantum-24h-title">🚀 Quantum 24H Auto Trader</h1>
                <p className="quantum-24h-subtitle">Institutional-Grade Automated Trading System</p>
            </div>

            <div className="quantum-24h-unified-page">
                <section className="section-session-control">
                    <h2 className="section-title">Session Control</h2>
                    <div className="section-content">
                        <SessionConfigPanel />
                        <HourlyTargetTracker />
                        <SessionTargetTracker />
                    </div>
                </section>

                <section className="section-risk-management">
                    <h2 className="section-title">Risk Management</h2>
                    <div className="section-content">
                        <AutoStakeCalculator />
                        <MartingaleSettings />
                        <LossProtectionPanel />
                    </div>
                </section>

                {quantum24hAutoTraderStore.is_recovery_mode && (
                    <section className="section-recovery">
                        <RecoveryMode />
                    </section>
                )}

                <section className="section-market-analysis">
                    <h2 className="section-title">Market Power Analysis</h2>
                    <div className="section-content">
                        <MarketPowerBoard show_limited={false} />
                    </div>
                    <div className="section-content zones-row">
                        <SafeZonesPanel />
                        <DangerZonesPanel />
                    </div>
                </section>

                <section className="section-trading-signals">
                    <h2 className="section-title">Trading Signals</h2>
                    <div className="section-content">
                        <SignalEngine />
                    </div>
                </section>

                <section className="section-trading-console">
                    <h2 className="section-title">Live Trading</h2>
                    <div className="section-content">
                        <LiveTradingConsole />
                        <ActiveTradesPanel />
                    </div>
                </section>

                <section className="section-ai-insights">
                    <h2 className="section-title">AI Insights</h2>
                    <div className="section-content">
                        <AIInsightsPanel />
                    </div>
                </section>

                <section className="section-performance">
                    <h2 className="section-title">Performance Analytics</h2>
                    <div className="section-content">
                        <PerformanceDashboard />
                        <TransactionHistory />
                    </div>
                </section>
            </div>

            <FooterStatusBar />
        </div>
    );
});

Quantum24hAutoTrader.displayName = 'Quantum24hAutoTrader';

export default Quantum24hAutoTrader;
