import derivApiService from '@/lib/deriv-api-service';
import type { ActiveSymbols } from '@deriv/api-types';

interface CachedSymbols {
  symbols: ActiveSymbols;
  timestamp: number;
}

/**
 * Caches active symbols to prevent RateLimit errors
 * - Stores in memory for current session
 * - Persists to localStorage for 24 hours
 * - Only fetches from API on login or manual refresh
 */
export class ActiveSymbolsCacheService {
  private static instance: ActiveSymbolsCacheService;
  private memoryCache: CachedSymbols | null = null;
  private cacheDurationMs = 24 * 60 * 60 * 1000; // 24 hours
  private readonly STORAGE_KEY = 'deriv_active_symbols_cache';
  private readonly STORAGE_TIMESTAMP_KEY = 'deriv_active_symbols_timestamp';

  private constructor() {
    this.loadFromStorage();
  }

  static getInstance(): ActiveSymbolsCacheService {
    if (!ActiveSymbolsCacheService.instance) {
      ActiveSymbolsCacheService.instance = new ActiveSymbolsCacheService();
    }
    return ActiveSymbolsCacheService.instance;
  }

  /**
   * Get active symbols from cache or fetch from API if expired
   */
  async getSymbols(forceRefresh: boolean = false): Promise<ActiveSymbols> {
    // Return memory cache if valid and not forcing refresh
    if (this.memoryCache && !forceRefresh && this.isCacheValid()) {
      console.log('[ActiveSymbolsCacheService] Returning cached symbols from memory');
      return this.memoryCache.symbols;
    }

    // Check localStorage if memory cache is empty
    if (!this.memoryCache && !forceRefresh) {
      const storageCache = this.loadFromStorage();
      if (storageCache) {
        console.log('[ActiveSymbolsCacheService] Returning cached symbols from storage');
        return storageCache.symbols;
      }
    }

    // Fetch from API
    console.log('[ActiveSymbolsCacheService] Fetching fresh symbols from API');
    try {
      const response = await derivApiService.sendRequest({
        active_symbols: 'brief',
        product_type: 'basic',
      });

      if (response.error) {
        console.error('[ActiveSymbolsCacheService] API Error:', response.error);
        // Return stale cache if available
        if (this.memoryCache) {
          return this.memoryCache.symbols;
        }
        throw new Error(response.error.message);
      }

      const symbols = response.active_symbols || [];
      this.setCache(symbols);
      return symbols;
    } catch (error) {
      console.error('[ActiveSymbolsCacheService] Failed to fetch symbols:', error);
      // Return stale cache if available
      if (this.memoryCache) {
        console.warn('[ActiveSymbolsCacheService] Returning stale cache due to API error');
        return this.memoryCache.symbols;
      }
      throw error;
    }
  }

  /**
   * Force refresh symbols from API
   */
  async manualRefresh(): Promise<ActiveSymbols> {
    console.log('[ActiveSymbolsCacheService] Manual refresh requested');
    return this.getSymbols(true);
  }

  /**
   * Clear cache (used on logout)
   */
  clearCache(): void {
    console.log('[ActiveSymbolsCacheService] Clearing cache');
    this.memoryCache = null;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.removeItem(this.STORAGE_KEY);
        localStorage.removeItem(this.STORAGE_TIMESTAMP_KEY);
      }
    } catch (error) {
      console.warn('[ActiveSymbolsCacheService] Failed to clear localStorage:', error);
    }
  }

  /**
   * Get a specific symbol or return null if not found
   */
  async getSymbol(symbol: string): Promise<any | null> {
    const symbols = await this.getSymbols();
    return symbols.find(s => s.symbol === symbol) || null;
  }

  /**
   * Check if a symbol is available
   */
  async isSymbolAvailable(symbol: string): Promise<boolean> {
    try {
      const sym = await this.getSymbol(symbol);
      return sym !== null && sym !== undefined;
    } catch {
      return false;
    }
  }

  /**
   * Find alternative symbol if primary is unavailable
   */
  async findAlternative(primarySymbol: string): Promise<string | null> {
    try {
      const symbols = await this.getSymbols();
      
      // Extract prefix (e.g., "1HZ" from "1HZ15V")
      const prefix = primarySymbol.replace(/\d+[V]?$/, '');
      
      // Look for symbols with same prefix
      for (const symbol of symbols) {
        if (symbol.symbol.startsWith(prefix)) {
          return symbol.symbol;
        }
      }
      
      // Fallback to first continuous symbol
      const continuous = symbols.find(s => 
        s.symbol.startsWith('R_') || s.symbol.startsWith('1HZ')
      );
      
      return continuous ? continuous.symbol : null;
    } catch (error) {
      console.error('[ActiveSymbolsCacheService] Error finding alternative:', error);
      return null;
    }
  }

  /**
   * Get all symbols for a specific market type
   */
  async getSymbolsByType(marketType: string): Promise<ActiveSymbols> {
    const symbols = await this.getSymbols();
    return symbols.filter(s => s.market === marketType);
  }

  /**
   * Get continuous volatility indices
   */
  async getContinuousIndices(): Promise<ActiveSymbols> {
    const symbols = await this.getSymbols();
    return symbols.filter(s => 
      s.symbol.startsWith('R_') || 
      s.symbol.startsWith('1HZ') || 
      s.symbol.startsWith('JD') ||
      s.symbol.startsWith('JUMP')
    );
  }

  /**
   * Set cache and persist to storage
   */
  private setCache(symbols: ActiveSymbols): void {
    const now = Date.now();
    this.memoryCache = { symbols, timestamp: now };
    
    // Try to save to localStorage
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(symbols));
        localStorage.setItem(this.STORAGE_TIMESTAMP_KEY, now.toString());
      }
    } catch (error) {
      console.warn('[ActiveSymbolsCacheService] Failed to save to localStorage:', error);
    }
  }

  /**
   * Load cache from localStorage
   */
  private loadFromStorage(): CachedSymbols | null {
    try {
      if (typeof window === 'undefined' || !window.localStorage) {
        return null;
      }

      const symbolsStr = localStorage.getItem(this.STORAGE_KEY);
      const timestampStr = localStorage.getItem(this.STORAGE_TIMESTAMP_KEY);

      if (!symbolsStr || !timestampStr) {
        return null;
      }

      const timestamp = parseInt(timestampStr, 10);
      const now = Date.now();

      // Check if cache is still valid
      if (now - timestamp > this.cacheDurationMs) {
        console.log('[ActiveSymbolsCacheService] Cache expired, clearing storage');
        localStorage.removeItem(this.STORAGE_KEY);
        localStorage.removeItem(this.STORAGE_TIMESTAMP_KEY);
        return null;
      }

      const symbols = JSON.parse(symbolsStr) as ActiveSymbols;
      this.memoryCache = { symbols, timestamp };
      return this.memoryCache;
    } catch (error) {
      console.warn('[ActiveSymbolsCacheService] Failed to load from localStorage:', error);
      return null;
    }
  }

  /**
   * Check if current cache is still valid
   */
  private isCacheValid(): boolean {
    if (!this.memoryCache) return false;
    const now = Date.now();
    return now - this.memoryCache.timestamp < this.cacheDurationMs;
  }

  /**
   * Get cache statistics (for debugging)
   */
  getCacheStats(): {
    isCached: boolean;
    isValid: boolean;
    age: number;
    symbolCount: number;
  } {
    return {
      isCached: this.memoryCache !== null,
      isValid: this.isCacheValid(),
      age: this.memoryCache ? Date.now() - this.memoryCache.timestamp : 0,
      symbolCount: this.memoryCache?.symbols.length || 0,
    };
  }
}

export default ActiveSymbolsCacheService.getInstance();
