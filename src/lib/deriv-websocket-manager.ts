const DEFAULT_APP_ID = '110211'
const DERIV_WS_URL = `wss://ws.derivws.com/websockets/v3?app_id=${DEFAULT_APP_ID}`

type PendingRequest = {
    resolve: (data: any) => void
    reject: (error: Error) => void
    timeoutId: number
}

export class DerivWebSocketManager {
    private static instance: DerivWebSocketManager | null = null
    private ws: WebSocket | null = null
    private connectionPromise: Promise<void> | null = null
    private pendingRequests: Map<number, PendingRequest> = new Map()
    private reqIdCounter = 1000
    private isConnectedAtLeastOnce = false

    public static getInstance(): DerivWebSocketManager {
        if (!DerivWebSocketManager.instance) {
            DerivWebSocketManager.instance = new DerivWebSocketManager()
        }
        return DerivWebSocketManager.instance
    }

    public async connect(): Promise<void> {
        if (this.isConnected()) {
            return Promise.resolve()
        }

        if (this.connectionPromise) {
            return this.connectionPromise
        }

        this.connectionPromise = new Promise((resolve, reject) => {
            try {
                this.ws = new WebSocket(DERIV_WS_URL)

                const timeoutId = window.setTimeout(() => {
                    const error = new Error('WebSocket connection timed out')
                    reject(error)
                    this.connectionPromise = null
                }, 10000)

                this.ws.addEventListener('open', () => {
                    window.clearTimeout(timeoutId)
                    this.isConnectedAtLeastOnce = true
                    this.connectionPromise = null
                    resolve()
                })

                this.ws.addEventListener('message', event => {
                    this.handleMessage(event)
                })

                this.ws.addEventListener('close', () => {
                    this.connectionPromise = null
                })

                this.ws.addEventListener('error', event => {
                    const error = new Error('WebSocket connection error')
                    reject(error)
                    this.connectionPromise = null
                })
            } catch (error) {
                this.connectionPromise = null
                reject(error)
            }
        })

        return this.connectionPromise
    }

    public isConnected(): boolean {
        return this.ws?.readyState === WebSocket.OPEN
    }

    public disconnect(): void {
        if (this.ws) {
            this.ws.close()
            this.ws = null
        }
        this.pendingRequests.forEach(({ reject, timeoutId }) => {
            window.clearTimeout(timeoutId)
            reject(new Error('WebSocket disconnected'))
        })
        this.pendingRequests.clear()
        this.connectionPromise = null
    }

    private handleMessage(event: MessageEvent): void {
        try {
            const data = JSON.parse(event.data)
            const reqId = typeof data.req_id === 'number' ? data.req_id : undefined
            if (reqId && this.pendingRequests.has(reqId)) {
                const pending = this.pendingRequests.get(reqId)
                if (pending) {
                    window.clearTimeout(pending.timeoutId)
                    this.pendingRequests.delete(reqId)
                    pending.resolve(data)
                }
                return
            }
        } catch {
            // Ignore invalid JSON from non-requested messages
        }
    }

    private send(message: any): void {
        if (!this.isConnected()) {
            throw new Error('WebSocket is not connected')
        }
        this.ws?.send(JSON.stringify(message))
    }

    private sendAndWait(message: any, timeoutMs = 15000): Promise<any> {
        if (!this.ws) {
            throw new Error('WebSocket is not initialized')
        }

        const req_id = this.reqIdCounter++
        const messageWithId = { ...message, req_id }

        return new Promise((resolve, reject) => {
            const timeoutId = window.setTimeout(() => {
                this.pendingRequests.delete(req_id)
                reject(new Error('Deriv request timed out'))
            }, timeoutMs)

            this.pendingRequests.set(req_id, { resolve, reject, timeoutId })
            this.send(messageWithId)
        })
    }

    public async getActiveSymbols(): Promise<any[]> {
        const response = await this.sendAndWait({ active_symbols: 'brief', product_type: 'basic' }, 15000)
        return response.active_symbols || []
    }

    public async getTicksHistory(symbol: string, count = 200): Promise<{ epoch: number; quote: number; pip_size: number }[]> {
        const response = await this.sendAndWait({ ticks_history: symbol, count, adjust_start_time: 1 }, 20000)
        const history = response.history || {}
        const prices: number[] = Array.isArray(history.prices)
            ? history.prices
            : Array.isArray(history.close)
                ? history.close
                : []
        const times: number[] = Array.isArray(history.times) ? history.times : []
        const pip_size = typeof history.pip_size === 'number' ? history.pip_size : 2

        return prices.map((quote, index) => ({
            epoch: times[index] ?? 0,
            quote,
            pip_size,
        }))
    }
}
