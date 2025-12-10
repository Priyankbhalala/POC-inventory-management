'use client';

import { useState } from 'react';
import { Store, ShoppingBag, Package, RefreshCw, CheckCircle, XCircle, AlertCircle, Trash2 } from 'lucide-react';

interface Platform {
  id: string;
  platformType: 'shopify' | 'woocommerce' | 'ebay';
  platformName: string;
  isConnected: boolean;
  shopDomain?: string;
  siteUrl?: string;
  lastSyncAt?: string;
  syncStatus: 'idle' | 'syncing' | 'error';
  syncError?: string;
}

interface PlatformListProps {
  platforms: Platform[];
  onRefresh: () => void;
  onSyncComplete?: () => void;
}

export default function PlatformList({ platforms, onRefresh, onSyncComplete }: PlatformListProps) {
  const [syncing, setSyncing] = useState<string | null>(null);

  const handleSync = async (platformId: string) => {
    if (!platformId) {
      alert('Error: Platform ID is missing. Please refresh the page and try again.');
      return;
    }

    setSyncing(platformId);
    try {
      console.log('🔄 Starting sync for platform:', platformId);
      
      const response = await fetch('/api/platforms/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          platformId,
          userId: 'default-user',
          syncType: 'full',
        }),
      });

      // Check if response is ok before trying to parse JSON
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const text = await response.text();
        console.error('❌ Invalid response from server:', text);
        alert(`Sync failed: Server returned invalid response (Status: ${response.status})\n\n${text.substring(0, 200)}`);
        onRefresh();
        return;
      }

      const data = await response.json();
      console.log('📦 Sync response:', data);

      if (!response.ok) {
        const errorMsg = data.error || 'Sync failed';
        const details = data.details ? `\n\nDetails: ${data.details}` : '';
        const debugInfo = data.debug ? `\n\nDebug Info:\n${JSON.stringify(data.debug, null, 2)}` : '';
        console.error('❌ Sync error:', { error: errorMsg, details, debug: data.debug });
        alert(`Sync failed: ${errorMsg}${details}${debugInfo}`);
        onRefresh();
        return;
      }

      if (data.success) {
        const skippedMsg = data.syncLog.itemsSkipped > 0 
          ? `\nSkipped: ${data.syncLog.itemsSkipped} (no inventory)` 
          : '';
        const message = `Sync completed!\n\nCreated: ${data.syncLog.itemsCreated}\nUpdated: ${data.syncLog.itemsUpdated}\nFailed: ${data.syncLog.itemsFailed}${skippedMsg}`;
        console.log('✅ Sync completed:', message);
        alert(message);
        onRefresh();
        // Trigger products refresh
        if (onSyncComplete) {
          onSyncComplete();
        }
      } else {
        console.error('❌ Sync returned success:false:', data);
        alert(data.error || 'Sync failed');
        onRefresh();
      }
    } catch (error: any) {
      console.error('❌ Error syncing:', error);
      console.error('Error details:', {
        message: error.message,
        stack: error.stack,
        name: error.name,
      });
      alert(`Failed to sync: ${error.message || 'Network error. Please check your connection and try again.'}\n\nIf this persists, check the browser console for more details.`);
      onRefresh();
    } finally {
      setSyncing(null);
    }
  };

  const getPlatformIcon = (type: string) => {
    switch (type) {
      case 'shopify':
        return <Store className="w-5 h-5 text-green-600" />;
      case 'woocommerce':
        return <ShoppingBag className="w-5 h-5 text-purple-600" />;
      case 'ebay':
        return <Package className="w-5 h-5 text-blue-600" />;
      default:
        return <Package className="w-5 h-5" />;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'idle':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'syncing':
        return <RefreshCw className="w-5 h-5 text-blue-500 animate-spin" />;
      case 'error':
        return <XCircle className="w-5 h-5 text-red-500" />;
      default:
        return <AlertCircle className="w-5 h-5 text-gray-500" />;
    }
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Never';
    return new Date(dateString).toLocaleString();
  };

  return (
    <div className="space-y-4">
      {platforms.map((platform) => (
        <div
          key={platform.id}
          className="border border-gray-200 rounded-lg p-4 md:p-6 hover:shadow-md transition-shadow"
        >
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-start space-x-4 flex-1 min-w-0">
              <div className="bg-gray-100 p-3 rounded-lg flex-shrink-0">
                {getPlatformIcon(platform.platformType)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <h3 className="text-lg font-semibold text-gray-900">
                    {platform.platformName}
                  </h3>
                  <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-800 rounded whitespace-nowrap">
                    {platform.platformType}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 md:gap-4 text-sm text-gray-600">
                  <div 
                    className="flex items-center space-x-1"
                    title={
                      platform.syncStatus === 'idle' 
                        ? 'Platform is connected and ready. Click Sync to fetch products.'
                        : platform.syncStatus === 'syncing'
                        ? 'Products are being synced. Please wait...'
                        : 'Last sync failed. Check error message below.'
                    }
                  >
                    {getStatusIcon(platform.syncStatus)}
                    <span className="capitalize">
                      {platform.syncStatus === 'idle' ? 'Ready' : platform.syncStatus}
                    </span>
                  </div>
                  {platform.shopDomain && (
                    <span className="truncate">{platform.shopDomain}</span>
                  )}
                  {platform.siteUrl && (
                    <span className="truncate">{new URL(platform.siteUrl).hostname}</span>
                  )}
                  <span className="whitespace-nowrap">Last sync: {formatDate(platform.lastSyncAt)}</span>
                </div>
                {platform.syncStatus === 'idle' && !platform.lastSyncAt && (
                  <div className="mt-2 text-sm text-blue-600 bg-blue-50 p-2 rounded">
                    💡 Platform is connected and ready. Click the "Sync" button to fetch products from {platform.platformType}.
                  </div>
                )}
                {platform.syncError && (
                  <div className="mt-2 text-sm text-red-600 bg-red-50 p-2 rounded">
                    Error: {platform.syncError}
                  </div>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap lg:flex-shrink-0 border-t lg:border-t-0 lg:border-l pt-4 lg:pt-0 lg:pl-4 lg:ml-4">
              <button
                onClick={async () => {
                  try {
                    const response = await fetch('/api/platforms/test-connection', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ platformId: platform.id, userId: 'default-user' }),
                    });
                    const data = await response.json();
                    if (data.success) {
                      alert(`✅ Connection test successful!\n\n${data.message}`);
                    } else {
                      alert(`❌ Connection test failed:\n\n${data.error}\n\n${data.details ? `Details: ${data.details}` : ''}`);
                    }
                  } catch (error: any) {
                    alert(`Connection test error: ${error.message}`);
                  }
                }}
                className="px-3 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors text-sm whitespace-nowrap shadow-sm"
                title="Test connection"
              >
                Test
              </button>
              {platform.platformType === 'shopify' && (
                <>
                  <button
                    onClick={async () => {
                      try {
                        const limit = prompt('How many products to fetch? (default: 5)', '5');
                        const numLimit = limit ? parseInt(limit) : 5;
                        if (isNaN(numLimit) || numLimit < 1) {
                          alert('Please enter a valid number');
                          return;
                        }
                        
                        const response = await fetch('/api/platforms/shopify/fetch-products', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ 
                            platformId: platform.id, 
                            userId: 'default-user',
                            limit: numLimit
                          }),
                        });
                        const data = await response.json();
                        if (data.success) {
                          const summary = data.summary;
                          const message = `✅ Fetched ${data.products.length} products with inventory!\n\n` +
                            `Total Products: ${summary.total_products}\n` +
                            `Total Variants: ${summary.total_variants}\n` +
                            `Variants with Inventory: ${summary.variants_with_inventory}\n` +
                            `Inventory Fetched: ${summary.inventory_fetched ? 'Yes' : 'No'}\n\n` +
                            `Check console for full details.`;
                          alert(message);
                          console.log('Products with inventory:', data.products);
                        } else {
                          alert(`❌ Failed to fetch products:\n\n${data.error}`);
                        }
                      } catch (error: any) {
                        alert(`Fetch error: ${error.message}`);
                      }
                    }}
                    className="px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm whitespace-nowrap shadow-sm"
                    title="Fetch products with inventory (preview)"
                  >
                    Preview
                  </button>
                  <button
                    onClick={async () => {
                      if (!confirm('Register webhooks for real-time updates? This will enable automatic synchronization when products change in Shopify.')) {
                        return;
                      }
                      try {
                        const response = await fetch('/api/platforms/shopify/register-webhooks', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ platformId: platform.id, userId: 'default-user' }),
                        });
                        const data = await response.json();
                        if (data.success) {
                          const successCount = data.webhooks.filter((w: any) => w.status === 'success' || w.status === 'exists').length;
                          alert(`✅ Webhooks registered!\n\n${data.message}\n\nRegistered: ${successCount}/${data.webhooks.length} webhooks`);
                          onRefresh();
                        } else {
                          alert(`❌ Failed to register webhooks:\n\n${data.error}`);
                        }
                      } catch (error: any) {
                        alert(`Webhook registration error: ${error.message}`);
                      }
                    }}
                    className="px-3 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors text-sm whitespace-nowrap shadow-sm"
                    title="Register webhooks for real-time updates"
                  >
                    Webhooks
                  </button>
                </>
              )}
              <button
                onClick={() => handleSync(platform.id)}
                disabled={syncing === platform.id || platform.syncStatus === 'syncing'}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center space-x-2 whitespace-nowrap shadow-sm"
              >
                <RefreshCw className={`w-4 h-4 ${syncing === platform.id ? 'animate-spin' : ''}`} />
                <span>Sync</span>
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

