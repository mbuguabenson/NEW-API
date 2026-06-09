import React from 'react';
import { observer } from 'mobx-react-lite';
import quantum24hAutoTraderStore from '../stores/Quantum24hAutoTraderStore';

const LiveTradingConsole = observer(() => {
    const [trade_type, set_trade_type] = React.useState<'over_under' | 'even_odd' | 'high_low'>('over_under');
    const [contract_type, set_contract_type] = React.useState<'over' | 'under'>('over');
    const [duration_value, set_duration_value] = React.useState(5);
    const [duration_unit, set_duration_unit] = React.useState<'seconds' | 'minutes' | 'hours'>('minutes');

    const place_trade = () => {
        quantum24hAutoTraderStore.placeQuickTrade(
            quantum24hAutoTraderStore.current_market,
            quantum24hAutoTraderStore.current_strategy,
            quantum24hAutoTraderStore.current_stake,
            trade_type,
            contract_type,
            duration_value,
            duration_unit
        );
    };

    return (
        <div className="live-trading-console glass-card">
            <h3 className="panel-title">💹 Live Trading Console</h3>

            <div className="console-grid">
                <div className="console-section">
                    <label>Market</label>
                    <select
                        value={quantum24hAutoTraderStore.current_market}
                        onChange={(e) => {
                            quantum24hAutoTraderStore.current_market = e.target.value;
                        }}
                        className="console-select"
                    >
                        {quantum24hAutoTraderStore.available_markets.map((market) => (
                            <option key={market} value={market}>
                                {market}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="console-section">
                    <label>Strategy</label>
                    <select
                        value={quantum24hAutoTraderStore.current_strategy}
                        onChange={(e) => {
                            quantum24hAutoTraderStore.current_strategy = e.target.value;
                        }}
                        className="console-select"
                    >
                        {quantum24hAutoTraderStore.session_config.selected_strategies.map((strat) => (
                            <option key={strat} value={strat}>
                                {strat}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="console-section">
                    <label>Trade Type</label>
                    <select
                        value={trade_type}
                        onChange={(e) => set_trade_type(e.target.value)}
                        className="console-select"
                    >
                        <option value="over_under">Over/Under</option>
                        <option value="even_odd">Even/Odd</option>
                        <option value="high_low">High/Low</option>
                    </select>
                </div>

                <div className="console-section">
                    <label>Contract</label>
                    <select
                        value={contract_type}
                        onChange={(e) => set_contract_type(e.target.value)}
                        className="console-select"
                    >
                        <option value="over">Over</option>
                        <option value="under">Under</option>
                    </select>
                </div>

                <div className="console-section">
                    <label>Duration</label>
                    <div className="duration-row">
                        <input
                            type="number"
                            value={duration_value}
                            onChange={(e) => set_duration_value(Math.max(1, parseInt(e.target.value) || 1))}
                            className="console-input duration-input"
                            min="1"
                        />
                        <select
                            value={duration_unit}
                            onChange={(e) => set_duration_unit(e.target.value as 'seconds' | 'minutes' | 'hours')}
                            className="console-select duration-unit"
                        >
                            <option value="seconds">Seconds</option>
                            <option value="minutes">Minutes</option>
                            <option value="hours">Hours</option>
                        </select>
                    </div>
                </div>

                <div className="console-section">
                    <label>Stake</label>
                    <input
                        type="number"
                        value={quantum24hAutoTraderStore.current_stake}
                        onChange={(e) => {
                            quantum24hAutoTraderStore.current_stake = parseFloat(e.target.value);
                        }}
                        className="console-input"
                        step="1"
                        min="1"
                    />
                </div>
            </div>

            <button className="execute-trade-btn" onClick={place_trade}>
                📊 Place Trade
            </button>
        </div>
    );
});

LiveTradingConsole.displayName = 'LiveTradingConsole';
export default LiveTradingConsole;
