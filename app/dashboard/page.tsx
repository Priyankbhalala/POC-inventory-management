'use client';

import { useEffect, useState } from 'react';
import { ShoppingBag, Store, Package, RefreshCw, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import ConnectShopify from '@/components/ConnectShopify';
import ConnectWooCommerce from '@/components/ConnectWooCommerce';
import ConnecteBay from '@/components/ConnecteBay';
import PlatformList from '@/components/PlatformList';
import ProductsList from '@/components/ProductsList';
import SuccessNotification from '@/components/SuccessNotification';
import { createSupabaseClient } from '@/lib/supabase-client';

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

export default function Dashboard() {
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [loading, setLoading] = useState(true);
  const [showShopifyModal, setShowShopifyModal] = useState(false);
  const [showWooCommerceModal, setShowWooCommerceModal] = useState(false);
  const [showeBayModal, setShoweBayModal] = useState(false);
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [productsRefreshKey, setProductsRefreshKey] = useState(0);

  // Set up real-time subscriptions
  useEffect(() => {
    const supabase = createSupabaseClient();
    if (!supabase) {
      console.warn('⚠️ Supabase client not available, real-time updates disabled');
      return;
    }

    console.log('🔔 Setting up real-time subscriptions for platforms...');

    // Subscribe to platforms table changes
    const platformsChannel = supabase
      .channel('platforms-changes')
      .on(
        'postgres_changes',
        {
          event: '*', // Listen to INSERT, UPDATE, DELETE
          schema: 'public',
          table: 'platforms',
          filter: `user_id=eq.default-user`, // Only listen to changes for this user
        },
        (payload) => {
          console.log('📡 Real-time platform change detected:', payload.eventType, payload);
          
          // Refresh platforms list when any change occurs
          fetchPlatforms();
          
          // Show notification for new connections
          if (payload.eventType === 'INSERT') {
            const newPlatform = payload.new as any;
            setNotification({
              message: `${newPlatform.platform_type || 'Platform'} connected successfully! 🎉`,
              type: 'success',
            });
            // Also refresh products as new platform might have synced products
            setProductsRefreshKey(prev => prev + 1);
          } else if (payload.eventType === 'UPDATE') {
            const updatedPlatform = payload.new as any;
            // Check if last_sync_at changed (sync completed)
            if (updatedPlatform.last_sync_at) {
              setProductsRefreshKey(prev => prev + 1);
            }
          }
        }
      )
      .subscribe((status) => {
        console.log('📡 Platforms subscription status:', status);
      });

    // Cleanup subscription on unmount
    return () => {
      console.log('🧹 Cleaning up real-time subscriptions...');
      supabase.removeChannel(platformsChannel);
    };
  }, []);

  useEffect(() => {
    const initializeDashboard = async () => {
      await fetchPlatforms();
      
      // Check for OAuth callback success/error
      const params = new URLSearchParams(window.location.search);
      const connected = params.get('connected');
      const platformId = params.get('platformId');
      const error = params.get('error');
      const successMessage = params.get('success');
      
      if (connected) {
        // Use custom success message if provided, otherwise use default
        const notificationMessage = successMessage 
          ? decodeURIComponent(successMessage)
          : `${connected.charAt(0).toUpperCase() + connected.slice(1)} connected successfully! 🎉`;
        
        setNotification({
          message: notificationMessage,
          type: 'success',
        });
        
        // Clean up URL parameters
        window.history.replaceState({}, '', '/dashboard');
        
        // Refresh platforms list after successful connection (for all platforms)
        // Wait a moment to ensure database has committed the changes
        // For eBay, wait a bit longer to ensure database replication
        const refreshDelay = connected === 'ebay' ? 2000 : 1000;
        setTimeout(async () => {
          console.log('🔄 Refreshing platforms after connection...');
          await fetchPlatforms();
          // Double-check after another moment for eBay
          if (connected === 'ebay') {
            setTimeout(async () => {
              console.log('🔄 Second refresh for eBay platform...');
              await fetchPlatforms();
            }, 1000);
          }
        }, refreshDelay);
        
        // If platformId is provided and it's a new Shopify connection, trigger sync
        if (platformId && connected === 'shopify') {
          // Wait a bit for platform to be saved in database, then trigger sync
          setTimeout(async () => {
            try {
              setNotification({
                message: 'Fetching products from Shopify... This may take a moment.',
                type: 'success',
              });
              
              if (!platformId) {
                console.error('❌ Platform ID is missing from URL parameters');
                setNotification({
                  message: 'Platform ID is missing. Please sync manually from the platform list.',
                  type: 'error',
                });
                return;
              }

              console.log('🔄 Auto-syncing platform after connection:', platformId);
              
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

              // Check response content type
              const contentType = response.headers.get('content-type');
              if (!contentType || !contentType.includes('application/json')) {
                const text = await response.text();
                console.error('❌ Invalid response from sync API:', text);
                setNotification({
                  message: `Sync failed: Server returned invalid response (Status: ${response.status})`,
                  type: 'error',
                });
                await fetchPlatforms();
                return;
              }

              const data = await response.json();
              console.log('📦 Auto-sync response:', data);

              if (response.ok && data.success) {
                const skippedMsg = data.syncLog.itemsSkipped > 0 
                  ? ` (${data.syncLog.itemsSkipped} skipped - no inventory)` 
                  : '';
                setNotification({
                  message: `Products fetched successfully! ${data.syncLog.itemsCreated} created, ${data.syncLog.itemsUpdated} updated${skippedMsg}`,
                  type: 'success',
                });
                // Refresh platforms and products
                await fetchPlatforms();
                setProductsRefreshKey(prev => prev + 1);
              } else {
                const errorMsg = data.error || 'Unknown error';
                const details = data.details ? ` - ${data.details}` : '';
                const debugInfo = data.debug ? `\n\nDebug: ${JSON.stringify(data.debug)}` : '';
                console.error('❌ Auto-sync error:', { error: errorMsg, details, debug: data.debug });
                setNotification({
                  message: `Failed to fetch products: ${errorMsg}${details}${debugInfo}`,
                  type: 'error',
                });
                await fetchPlatforms();
              }
            } catch (error: any) {
              console.error('❌ Error syncing after connection:', error);
              console.error('Error details:', {
                message: error.message,
                stack: error.stack,
                name: error.name,
              });
              setNotification({
                message: `Error fetching products: ${error.message || 'Network error'}. Please try syncing manually.`,
                type: 'error',
              });
              await fetchPlatforms();
            }
          }, 3000); // Wait 3 seconds for platform to be fully saved and committed to database
        }
      }
      if (error) {
        const errorDetails = params.get('details');
        let errorMessage = 'Connection failed';
        if (error === 'shopify_oauth_failed' || error.startsWith('shopify_')) {
          errorMessage = errorDetails 
            ? decodeURIComponent(errorDetails)
            : 'Shopify connection failed. Please try again.';
        } else if (error === 'ebay_oauth_failed' || error.startsWith('ebay_')) {
          errorMessage = errorDetails 
            ? decodeURIComponent(errorDetails)
            : 'eBay connection failed. Please try again.';
        } else if (error === 'shopify_config_missing') {
          errorMessage = 'Shopify API credentials not configured. Please check your environment variables.';
        } else if (errorDetails) {
          errorMessage = decodeURIComponent(errorDetails);
        }
        setNotification({
          message: errorMessage,
          type: 'error',
        });
        window.history.replaceState({}, '', '/dashboard');
      }
    };

    initializeDashboard();
  }, []);

  const fetchPlatforms = async () => {
    try {
      console.log('🔄 Fetching platforms...');
      const response = await fetch('/api/platforms/list?userId=default-user');
      const data = await response.json();
      console.log('📋 Platforms response:', data);
      
      if (data.success) {
        console.log(`✅ Found ${data.platforms.length} platforms`);
        setPlatforms(data.platforms);
        
        // Show debug info in development
        if (process.env.NODE_ENV === 'development' && data.debug) {
          console.log('🔍 Debug info:', data.debug);
        }
      } else {
        console.error('❌ Failed to fetch platforms:', data.error);
        setNotification({
          message: `Failed to load platforms: ${data.error}`,
          type: 'error',
        });
      }
    } catch (error: any) {
      console.error('❌ Error fetching platforms:', error);
      setNotification({
        message: `Network error: ${error.message || 'Failed to fetch platforms'}`,
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  const getPlatformIcon = (type: string) => {
    switch (type) {
      case 'shopify':
        return <Store className="w-6 h-6" />;
      case 'woocommerce':
        return <ShoppingBag className="w-6 h-6" />;
      case 'ebay':
        return <Package className="w-6 h-6" />;
      default:
        return <Package className="w-6 h-6" />;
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

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2">
              Inventory Management Dashboard
            </h1>
            <p className="text-gray-600">
              Connect your e-commerce platforms and manage inventory in one place
            </p>
          </div>
          <button
            onClick={async () => {
              try {
                const response = await fetch('/api/platforms/debug?userId=default-user');
                const data = await response.json();
                if (data.success) {
                  const message = `📊 Platform Debug Info\n\n` +
                    `Total Platforms: ${data.stats.total}\n` +
                    `For User ID: ${data.stats.forUserId}\n` +
                    `Connected: ${data.stats.connected}\n\n` +
                    `By Type:\n` +
                    `- Shopify: ${data.stats.byType.shopify}\n` +
                    `- WooCommerce: ${data.stats.byType.woocommerce}\n` +
                    `- eBay: ${data.stats.byType.ebay}\n\n` +
                    `Check console for full details.`;
                  alert(message);
                  console.log('🔍 Full debug data:', data);
                } else {
                  alert(`Debug failed: ${data.error}`);
                }
              } catch (error: any) {
                alert(`Debug error: ${error.message}`);
              }
            }}
            className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors text-sm"
            title="Debug platform connections"
          >
            🔍 Debug
          </button>
        </div>

        {/* Connect Buttons */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <button
            onClick={() => setShowShopifyModal(true)}
            className="bg-white rounded-xl shadow-lg p-6 hover:shadow-xl transition-shadow border-2 border-transparent hover:border-green-500"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                <div className="bg-green-100 p-3 rounded-lg">
                  <Store className="w-8 h-8 text-green-600" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-gray-900">Shopify</h3>
                  <p className="text-sm text-gray-500">Connect your Shopify store</p>
                </div>
              </div>
            </div>
            <div className="text-right">
              <span className="text-green-600 font-medium">Connect →</span>
            </div>
          </button>

          <button
            onClick={() => setShowWooCommerceModal(true)}
            className="bg-white rounded-xl shadow-lg p-6 hover:shadow-xl transition-shadow border-2 border-transparent hover:border-purple-500"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                <div className="bg-purple-100 p-3 rounded-lg">
                  <ShoppingBag className="w-8 h-8 text-purple-600" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-gray-900">WooCommerce</h3>
                  <p className="text-sm text-gray-500">Connect your WooCommerce store</p>
                </div>
              </div>
            </div>
            <div className="text-right">
              <span className="text-purple-600 font-medium">Connect →</span>
            </div>
          </button>

          <button
            onClick={() => setShoweBayModal(true)}
            className="bg-white rounded-xl shadow-lg p-6 hover:shadow-xl transition-shadow border-2 border-transparent hover:border-blue-500"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                <div className="bg-blue-100 p-3 rounded-lg">
                  <Package className="w-8 h-8 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-gray-900">eBay</h3>
                  <p className="text-sm text-gray-500">Connect your eBay account</p>
                </div>
              </div>
            </div>
            <div className="text-right">
              <span className="text-blue-600 font-medium">Connect →</span>
            </div>
          </button>
        </div>

        {/* Connected Platforms */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-8">
          <h2 className="text-2xl font-semibold text-gray-900 mb-6">Connected Platforms</h2>
          
          {loading ? (
            <div className="text-center py-8">
              <RefreshCw className="w-8 h-8 text-gray-400 animate-spin mx-auto mb-2" />
              <p className="text-gray-500">Loading platforms...</p>
            </div>
          ) : platforms.length === 0 ? (
            <div className="text-center py-12">
              <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 text-lg">No platforms connected yet</p>
              <p className="text-gray-400 text-sm mt-2">Click on a platform above to get started</p>
            </div>
          ) : (
            <PlatformList 
              platforms={platforms} 
              onRefresh={fetchPlatforms}
              onSyncComplete={() => setProductsRefreshKey(prev => prev + 1)}
            />
          )}
        </div>

        {/* Products Inventory */}
        <div className="bg-white rounded-xl shadow-lg p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-semibold text-gray-900">Products Inventory</h2>
            <div className="text-sm text-gray-500">
              Synced products from all platforms
            </div>
          </div>
          <ProductsList key={productsRefreshKey} />
        </div>
      </div>

      {/* Modals */}
      {showShopifyModal && (
        <ConnectShopify onClose={() => setShowShopifyModal(false)} onSuccess={fetchPlatforms} />
      )}
      {showWooCommerceModal && (
        <ConnectWooCommerce onClose={() => setShowWooCommerceModal(false)} onSuccess={fetchPlatforms} />
      )}
      {showeBayModal && (
        <ConnecteBay onClose={() => setShoweBayModal(false)} onSuccess={fetchPlatforms} />
      )}

      {/* Success/Error Notification */}
      {notification && (
        <SuccessNotification
          message={notification.message}
          type={notification.type}
          onClose={() => setNotification(null)}
        />
      )}
    </div>
  );
}

