'use client'

import { useState } from 'react'
import { createPublicClient, http, createWalletClient, custom } from 'viem'

const ritualTestnet = {
  id: 1979,
  name: 'Ritual Testnet',
  nativeCurrency: { name: 'Ritual', symbol: 'RITUAL', decimals: 18 },
  rpcUrls: { default: { http: ['https://rpc.ritualfoundation.org'] } },
  blockExplorers: { default: { name: 'Ritual Explorer', url: 'https://explorer.ritualfoundation.org' } },
}

const CONTRACT_ADDRESS = '0x6E54B1BBD240A958C172fb8071666CeA934E8B5a'

const ABI = [
  {
    name: 'analyze',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [],
    outputs: [],
  },
  {
    name: 'getLatestSignal',
    type: 'function',
    stateMutability: 'view',
    inputs: [],
    outputs: [
      { name: 'signal', type: 'string' },
      { name: 'reasoning', type: 'string' },
      { name: 'timestamp', type: 'uint256' },
    ],
  },
] as const

declare global {
  interface Window {
    ethereum?: any
  }
}

export default function Home() {
  const [signal, setSignal] = useState<string | null>(null)
  const [reasoning, setReasoning] = useState<string | null>(null)
  const [timestamp, setTimestamp] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [walletAddress, setWalletAddress] = useState<string | null>(null)

  const publicClient = createPublicClient({
    chain: ritualTestnet,
    transport: http(),
  })

  const connectWallet = async () => {
    try {
      if (!window.ethereum) {
        setError('MetaMask not found. Please install MetaMask.')
        return
      }
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' })
      setWalletAddress(accounts[0])
      setError(null)
      try {
        await window.ethereum.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: '0x7BB' }],
        })
      } catch {
        await window.ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [{
            chainId: '0x7BB',
            chainName: 'Ritual Testnet',
            nativeCurrency: { name: 'Ritual', symbol: 'RITUAL', decimals: 18 },
            rpcUrls: ['https://rpc.ritualfoundation.org'],
            blockExplorerUrls: ['https://explorer.ritualfoundation.org'],
          }],
        })
      }
    } catch {
      setError('Failed to connect wallet')
    }
  }

  const fetchSignal = async () => {
    try {
      setLoading(true)
      setError(null)
      const result = await publicClient.readContract({
        address: CONTRACT_ADDRESS,
        abi: ABI,
        functionName: 'getLatestSignal',
      })
      setSignal(result[0] || 'NO SIGNAL YET')
      setReasoning(result[1] || 'No reasoning available yet. Run analyze first.')
      const ts = Number(result[2])
      setTimestamp(ts > 0 ? new Date(ts * 1000).toLocaleString() : 'Never')
    } catch {
      setError('Failed to fetch signal from contract')
    } finally {
      setLoading(false)
    }
  }

  const runAnalyze = async () => {
    if (!walletAddress) {
      setError('Please connect your wallet first')
      return
    }
    try {
      setAnalyzing(true)
      setError(null)
      const walletClient = createWalletClient({
        chain: ritualTestnet,
        transport: custom(window.ethereum),
      })
      await walletClient.writeContract({
        address: CONTRACT_ADDRESS,
        abi: ABI,
        functionName: 'analyze',
        account: walletAddress as `0x${string}`,
      })
      setTimeout(fetchSignal, 3000)
    } catch (err: any) {
      setError(err?.message?.includes('Not owner')
        ? 'Only the contract owner can run analyze'
        : 'Transaction failed. Check your wallet and gas.')
    } finally {
      setAnalyzing(false)
    }
  }

  const signalColor =
    signal === 'BUY' ? 'text-green-400 border-green-400' :
    signal === 'SELL' ? 'text-red-400 border-red-400' :
    signal === 'HOLD' ? 'text-yellow-400 border-yellow-400' :
    'text-gray-400 border-gray-700'

  const signalBg =
    signal === 'BUY' ? 'bg-green-400/10' :
    signal === 'SELL' ? 'bg-red-400/10' :
    signal === 'HOLD' ? 'bg-yellow-400/10' :
    'bg-gray-900'

  return (
    <main className="min-h-screen bg-[#0a0a0f] text-white font-mono">
      {/* Header */}
      <div className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-purple-500 animate-pulse" />
          <span className="text-purple-400 font-bold tracking-widest text-sm uppercase">Sentiment Trader</span>
          <span className="text-gray-600 text-xs hidden sm:block">// Ritual Testnet</span>
        </div>
        <button
          onClick={connectWallet}
          className="text-xs border border-purple-500 text-purple-400 px-4 py-2 hover:bg-purple-500/10 transition-colors"
        >
          {walletAddress
            ? `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`
            : 'Connect Wallet'}
        </button>
      </div>

      <div className="max-w-2xl mx-auto px-6 py-16">
        {/* Title */}
        <div className="mb-12">
          <p className="text-gray-600 text-xs tracking-widest uppercase mb-2">AI Agent — Onchain Intelligence</p>
          <h1 className="text-4xl font-bold text-white leading-tight">
            BTC / ETH<br />
            <span className="text-purple-400">Market Signal</span>
          </h1>
          <p className="text-gray-500 text-sm mt-3 leading-relaxed">
            Fetches live price + news data, runs LLM analysis onchain via Ritual precompiles, returns a trade signal stored permanently on the blockchain.
          </p>
        </div>

        {/* Signal Display */}
        <div className={`border ${signalColor} ${signalBg} p-8 mb-6 transition-all duration-500`}>
          <div className="flex items-center justify-between mb-4">
            <span className="text-gray-500 text-xs tracking-widest uppercase">Latest Onchain Signal</span>
            {timestamp && <span className="text-gray-600 text-xs">{timestamp}</span>}
          </div>
          <div className={`text-6xl font-bold tracking-widest mb-4 ${signalColor}`}>
            {loading ? '...' : signal || '---'}
          </div>
          {reasoning && (
            <p className="text-gray-400 text-sm leading-relaxed border-t border-gray-800 pt-4 mt-4">
              {reasoning.length > 300 ? reasoning.slice(0, 300) + '...' : reasoning}
            </p>
          )}
          {!reasoning && !loading && (
            <p className="text-gray-600 text-sm mt-2">Click &quot;Read Signal&quot; to fetch the latest result from the contract.</p>
          )}
        </div>

        {/* Error */}
        {error && (
          <div className="border border-red-800 bg-red-900/10 text-red-400 text-xs p-3 mb-6">
            ⚠ {error}
          </div>
        )}

        {/* Actions */}
        <div className="grid grid-cols-2 gap-3 mb-8">
          <button
            onClick={fetchSignal}
            disabled={loading}
            className="border border-gray-700 text-gray-300 py-3 text-sm hover:border-gray-500 hover:text-white transition-colors disabled:opacity-40"
          >
            {loading ? 'Fetching...' : '↓ Read Signal'}
          </button>
          <button
            onClick={runAnalyze}
            disabled={analyzing || !walletAddress}
            className="border border-purple-500 text-purple-400 py-3 text-sm hover:bg-purple-500/10 transition-colors disabled:opacity-40"
          >
            {analyzing ? 'Running...' : '⚡ Run Analyze'}
          </button>
        </div>

        {!walletAddress && (
          <p className="text-gray-600 text-xs text-center mb-8">
            Connect your wallet to run the analyze function
          </p>
        )}

        {/* Contract Info */}
        <div className="border border-gray-800 p-4 text-xs text-gray-600 space-y-2">
          <div className="flex justify-between">
            <span>Contract</span>
            <a
              href={`https://explorer.ritualfoundation.org/address/${CONTRACT_ADDRESS}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-purple-500 hover:text-purple-400 transition-colors"
            >
              {CONTRACT_ADDRESS.slice(0, 10)}...{CONTRACT_ADDRESS.slice(-8)} ↗
            </a>
          </div>
          <div className="flex justify-between">
            <span>Network</span>
            <span className="text-gray-400">Ritual Testnet (Chain 1979)</span>
          </div>
          <div className="flex justify-between">
            <span>Verified</span>
            <span className="text-green-400">✓ Source code public</span>
          </div>
          <div className="flex justify-between">
            <span>Precompiles</span>
            <span className="text-gray-400">HTTP (0x0801) + LLM (0x0802)</span>
          </div>
        </div>
      </div>
    </main>
  )
}
