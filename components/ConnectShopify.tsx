'use client';

import { useState } from 'react';
import { X, Store } from 'lucide-react';

interface ConnectShopifyProps {
  onClose: () => void;
  onSuccess: () => void;
}

export default function ConnectShopify({ onClose, onSuccess }: ConnectShopifyProps) {
  const [shop, setShop] = useState('');
  const [loading, setLoading] = useState(false);

  const handleConnect = async () => {
    if (!shop.trim()) {
      alert('Please enter your Shopify store domain');
      return;
    }

    // Normalize the shop input (remove protocol, trailing slash, etc.)
    let normalizedShop = shop.trim().toLowerCase();
    normalizedShop = normalizedShop.replace(/^https?:\/\//, ''); // Remove http:// or https://
    normalizedShop = normalizedShop.replace(/\/$/, ''); // Remove trailing slash
    normalizedShop = normalizedShop.split('/')[0]; // Remove any path

    setLoading(true);
    try {
      console.log('🔗 Initiating Shopify OAuth:', { original: shop, normalized: normalizedShop });
      // Redirect to OAuth flow
      window.location.href = `/api/platforms/shopify/oauth?shop=${encodeURIComponent(normalizedShop)}&userId=default-user`;
      // Note: setLoading(false) won't execute because page redirects
    } catch (error) {
      console.error('Error connecting Shopify:', error);
      alert('Failed to connect Shopify. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <div className="bg-green-100 p-2 rounded-lg">
              <Store className="w-6 h-6 text-green-600" />
            </div>
            <h2 className="text-2xl font-semibold text-gray-900">Connect Shopify</h2>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Shopify Store Domain
            </label>
            <input
              type="text"
              value={shop}
              onChange={(e) => setShop(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && shop.trim() && !loading) {
                  handleConnect();
                }
              }}
              placeholder="your-store.myshopify.com or just your-store"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-black placeholder:text-gray-400"
              disabled={loading}
            />
            <p className="text-xs text-gray-500 mt-1">
              Enter your store domain. You can use:
              <br />• <code className="bg-gray-100 px-1 rounded">your-store.myshopify.com</code>
              <br />• <code className="bg-gray-100 px-1 rounded">your-store</code> (we'll add .myshopify.com)
            </p>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-sm text-blue-800">
              <strong>Note:</strong> You'll be redirected to Shopify to authorize this application.
              Make sure you have admin access to your store.
            </p>
          </div>

          <div className="flex space-x-3 pt-4">
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleConnect}
              disabled={loading || !shop.trim()}
              className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? 'Connecting...' : 'Connect'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}


