import activeSymbolsCache from '@/services/active-symbols-cache';
import type { ActiveSymbols } from '@deriv/api-types';

/**
 * Validates market symbols before subscription
 * - Checks if symbol exists in active_symbols
 * - Verifies market is open
 * - Provides fallback symbols
 */
export class MarketValidator {
  private static instance: MarketValidator;
  private validationCache: Map<string, boolean> = new Map();
  private readonly CACHE_MAX_SIZE = 1000;

  private constructor() {}

  static getInstance(): MarketValidator {
    if (!MarketValidator.instance) {
      MarketValidator.instance = new MarketValidator();
    }
    return MarketValidator.instance;
  }

  /**
   * Validate if a symbol is available and can be subscribed
   */
  async validateSymbol(symbol: string): Promise<boolean> {
    // Check validation cache first
    if (this.validationCache.has(symbol)) {
      const cached = this.validationCache.get(symbol);
      console.log(`[MarketValidator] Cache hit for ${symbol}: ${cached}`);
      return cached || false;
    }

    try {
      const isValid = await activeSymbolsCache.isSymbolAvailable(symbol);
      
      // Store in cache (with max size limit)
      if (this.validationCache.size >= this.CACHE_MAX_SIZE) {
        const firstKey = this.validationCache.keys().next().value;
        this.validationCache.delete(firstKey);
      }
      this.validationCache.set(symbol, isValid);

      if (isValid) {
        console.log(`[MarketValidator] Symbol ${symbol} is valid`);
      } else {
        console.warn(`[MarketValidator] Symbol ${symbol} is not available`);
      }

      return isValid;
    } catch (error) {
      console.error(`[MarketValidator] Error validating ${symbol}:`, error);
      return false;
    }
  }

  /**
   * Validate multiple symbols at once
   */
  async validateSymbols(symbols: string[]): Promise<Map<string, boolean>> {
    const results = new Map<string, boolean>();

    const promises = symbols.map(async symbol => {
      const isValid = await this.validateSymbol(symbol);
      results.set(symbol, isValid);
    });

    await Promise.all(promises);
    return results;
  }

  /**
   * Find the best available symbol (primary or fallback)
   */
  async findBestSymbol(primarySymbol: string): Promise<{
    symbol: string;
    isFallback: boolean;
    reason?: string;
  }> {
    // First check if primary is available
    if (await this.validateSymbol(primarySymbol)) {
      return {
        symbol: primarySymbol,
        isFallback: false,
      };
    }

    console.warn(`[MarketValidator] Primary symbol ${primarySymbol} unavailable, finding alternative`);

    // Try to find alternative
    const alternative = await activeSymbolsCache.findAlternative(primarySymbol);

    if (alternative && (await this.validateSymbol(alternative))) {
      return {
        symbol: alternative,
        isFallback: true,
        reason: `Primary symbol ${primarySymbol} unavailable, using ${alternative}`,
      };
    }

    // Try to get any continuous index
    const continuous = await activeSymbolsCache.getContinuousIndices();
    if (continuous.length > 0) {
      const fallbackSymbol = continuous[0].symbol;
      return {
        symbol: fallbackSymbol,
        isFallback: true,
        reason: `Using default continuous index ${fallbackSymbol}`,
      };
    }

    throw new Error(`No valid symbols available (primary: ${primarySymbol})`);
  }

  /**
   * Validate a batch of symbols for scanning
   * Returns only valid symbols
   */
  async filterValidSymbols(symbols: string[]): Promise<string[]> {
    const validations = await this.validateSymbols(symbols);
    
    const valid = Array.from(validations.entries())
      .filter(([_, isValid]) => isValid)
      .map(([symbol]) => symbol);

    console.log(`[MarketValidator] Filtered ${symbols.length} symbols to ${valid.length} valid ones`);
    return valid;
  }

  /**
   * Get detailed validation report for a symbol
   */
  async getValidationReport(symbol: string): Promise<{
    symbol: string;
    isValid: boolean;
    market?: string;
    displayName?: string;
    isContinuous?: boolean;
    submarket?: string;
  }> {
    const activeSymbols = await activeSymbolsCache.getSymbols();
    const foundSymbol = activeSymbols.find(s => s.symbol === symbol);

    if (!foundSymbol) {
      return {
        symbol,
        isValid: false,
      };
    }

    return {
      symbol,
      isValid: true,
      market: foundSymbol.market,
      displayName: foundSymbol.display_name,
      isContinuous: foundSymbol.symbol.startsWith('R_') || foundSymbol.symbol.startsWith('1HZ'),
      submarket: foundSymbol.submarket,
    };
  }

  /**
   * Validate if group of symbols is available
   */
  async validateSymbolGroup(
    symbols: string[],
    allowFallback: boolean = true
  ): Promise<{
    valid: string[];
    invalid: string[];
    fallbacks: Map<string, string>;
  }> {
    const valid: string[] = [];
    const invalid: string[] = [];
    const fallbacks: Map<string, string> = new Map();

    for (const symbol of symbols) {
      if (await this.validateSymbol(symbol)) {
        valid.push(symbol);
      } else {
        invalid.push(symbol);

        if (allowFallback) {
          const alternative = await activeSymbolsCache.findAlternative(symbol);
          if (alternative) {
            fallbacks.set(symbol, alternative);
            valid.push(alternative);
          }
        }
      }
    }

    console.log(
      `[MarketValidator] Group validation: ${valid.length} valid, ${invalid.length} invalid, ${fallbacks.size} with fallbacks`
    );

    return { valid, invalid, fallbacks };
  }

  /**
   * Clear validation cache
   */
  clearCache(): void {
    console.log('[MarketValidator] Clearing validation cache');
    this.validationCache.clear();
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): {
    size: number;
    maxSize: number;
    hitRate: number;
  } {
    return {
      size: this.validationCache.size,
      maxSize: this.CACHE_MAX_SIZE,
      hitRate: this.validationCache.size > 0 ? 
        (this.validationCache.size / this.CACHE_MAX_SIZE) * 100 : 0,
    };
  }
}

export default MarketValidator.getInstance();
