'use client';

import { useState, useEffect } from 'react';
import { Package, Search, RefreshCw, TrendingUp, DollarSign, Plus, Edit, Trash2, X } from 'lucide-react';
import { createSupabaseClient } from '@/lib/supabase-client';

interface Product {
  id: string;
  centralSku: string;
  productName: string;
  description?: string;
  barcode?: string;
  masterQuantity: number;
  masterPrice: number;
  platformMappings: Array<{
    platformId: string;
    platformType: 'shopify' | 'woocommerce' | 'ebay';
    externalId: string;
    externalSku: string;
    price: number;
    quantity: number;
    lastSyncedAt: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

interface ProductsListProps {
  platformId?: string;
}

export default function ProductsList({ platformId }: ProductsListProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [stats, setStats] = useState({
    totalProducts: 0,
    totalInventory: 0,
    totalValue: 0,
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formData, setFormData] = useState({
    centralSku: '',
    productName: '',
    description: '',
    barcode: '',
    masterQuantity: 0,
    masterPrice: 0,
    shopifyQuantity: 0,
    woocommerceQuantity: 0,
    ebayQuantity: 0,
    selectedPlatforms: [] as ('shopify' | 'woocommerce')[],
  });
  const [submitting, setSubmitting] = useState(false);
  const [availablePlatforms, setAvailablePlatforms] = useState<Array<{id: string, type: 'shopify' | 'woocommerce', name: string}>>([]);
  const [validationErrors, setValidationErrors] = useState<{
    shopifyQuantity?: string;
    woocommerceQuantity?: string;
    ebayQuantity?: string;
  }>({});

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '20',
        userId: 'default-user', // Ensure userId is included
      });
      if (platformId) {
        params.append('platformId', platformId);
      }

      console.log('Fetching products from:', `/api/products/list?${params}`);
      const response = await fetch(`/api/products/list?${params}`);
      const data = await response.json();

      console.log('Products API response:', data);

      if (data.success) {
        setProducts(data.products);
        setTotalPages(data.pagination.pages);

        // Calculate stats
        const totalInventory = data.products.reduce(
          (sum: number, p: Product) => sum + p.masterQuantity,
          0
        );
        const totalValue = data.products.reduce(
          (sum: number, p: Product) => sum + p.masterQuantity * p.masterPrice,
          0
        );

        setStats({
          totalProducts: data.pagination.total,
          totalInventory,
          totalValue,
        });

        if (data.pagination.total === 0) {
          console.warn('No products found in database. Make sure you have synced your platforms.');
        }
      } else {
        console.error('Products API error:', data.error);
      }
    } catch (error) {
      console.error('Error fetching products:', error);
    } finally {
      setLoading(false);
    }
  };

  // Set up real-time subscriptions for products
  useEffect(() => {
    const supabase = createSupabaseClient();
    if (!supabase) {
      console.warn('⚠️ Supabase client not available, real-time updates disabled');
      return;
    }

    console.log('🔔 Setting up real-time subscriptions for products...');

    // Subscribe to products table changes
    const productsChannel = supabase
      .channel('products-changes')
      .on(
        'postgres_changes',
        {
          event: '*', // Listen to INSERT, UPDATE, DELETE
          schema: 'public',
          table: 'products',
          filter: `user_id=eq.default-user`, // Only listen to changes for this user
        },
        (payload) => {
          console.log('📡 Real-time product change detected:', payload.eventType, payload);
          
          // Refresh products list when any change occurs
          // Only refresh if we're on page 1 or if it's a delete/insert (affects pagination)
          if (page === 1 || payload.eventType === 'INSERT' || payload.eventType === 'DELETE') {
            fetchProducts();
          } else if (payload.eventType === 'UPDATE') {
            // For updates, we can optionally refresh to show latest data
            // But we'll refresh to ensure consistency
            fetchProducts();
          }
        }
      )
      .subscribe((status) => {
        console.log('📡 Products subscription status:', status);
      });

    // Cleanup subscription on unmount
    return () => {
      console.log('🧹 Cleaning up products real-time subscriptions...');
      supabase.removeChannel(productsChannel);
    };
  }, [page, platformId]); // Re-subscribe if page or platformId changes

  useEffect(() => {
    fetchProducts();
    fetchAvailablePlatforms();
  }, [page, platformId]);

  const fetchAvailablePlatforms = async () => {
    try {
      const response = await fetch('/api/platforms/list?userId=default-user');
      const data = await response.json();
      if (data.success) {
        const platforms = data.platforms
          .filter((p: any) => (p.platformType === 'shopify' || p.platformType === 'woocommerce') && p.isConnected)
          .map((p: any) => ({
            id: p.id,
            type: p.platformType,
            name: p.platformName,
          }));
        setAvailablePlatforms(platforms);
      }
    } catch (error) {
      console.error('Error fetching platforms:', error);
    }
  };

  const filteredProducts = products.filter((product) =>
    product.productName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    product.centralSku.toLowerCase().includes(searchTerm.toLowerCase()) ||
    product.barcode?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getPlatformIcon = (type: string) => {
    switch (type) {
      case 'shopify':
        return '🟢';
      case 'woocommerce':
        return '🟣';
      case 'ebay':
        return '🔵';
      default:
        return '📦';
    }
  };

  // Get quantity for a specific platform type
  const getPlatformQuantity = (product: Product, platformType: 'shopify' | 'woocommerce' | 'ebay'): number => {
    const mappings = product.platformMappings.filter(m => m.platformType === platformType);
    if (mappings.length === 0) return 0;
    // Sum quantities from all variants of this platform type
    return mappings.reduce((sum, m) => sum + (m.quantity || 0), 0);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const openCreateModal = () => {
    setEditingProduct(null);
    setFormData({
      centralSku: '',
      productName: '',
      description: '',
      barcode: '',
      masterQuantity: 0,
      masterPrice: 0,
      shopifyQuantity: 0,
      woocommerceQuantity: 0,
      ebayQuantity: 0,
      selectedPlatforms: [],
    });
    setIsModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    // Get platform-specific quantities
    const shopifyQty = getPlatformQuantity(product, 'shopify');
    const woocommerceQty = getPlatformQuantity(product, 'woocommerce');
    const ebayQty = getPlatformQuantity(product, 'ebay');
    
    // Extract selected platforms from product's platformMappings
    const selectedPlatforms = product.platformMappings
      .map(m => m.platformType)
      .filter((type): type is 'shopify' | 'woocommerce' => type === 'shopify' || type === 'woocommerce')
      .filter((value, index, self) => self.indexOf(value) === index); // Remove duplicates
    
    setFormData({
      centralSku: product.centralSku,
      productName: product.productName,
      description: product.description || '',
      barcode: product.barcode || '',
      masterQuantity: product.masterQuantity,
      masterPrice: product.masterPrice,
      shopifyQuantity: shopifyQty,
      woocommerceQuantity: woocommerceQty,
      ebayQuantity: ebayQty,
      selectedPlatforms: selectedPlatforms,
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingProduct(null);
    setFormData({
      centralSku: '',
      productName: '',
      description: '',
      barcode: '',
      masterQuantity: 0,
      masterPrice: 0,
      shopifyQuantity: 0,
      woocommerceQuantity: 0,
      ebayQuantity: 0,
      selectedPlatforms: [],
    });
    setValidationErrors({});
  };

  const togglePlatform = (platform: 'shopify' | 'woocommerce') => {
    setFormData(prev => {
      const newPlatforms = prev.selectedPlatforms.includes(platform)
        ? prev.selectedPlatforms.filter(p => p !== platform)
        : [...prev.selectedPlatforms, platform];
      return { ...prev, selectedPlatforms: newPlatforms };
    });
  };

  // Validate quantities against master quantity
  const validateQuantities = () => {
    const errors: { shopifyQuantity?: string; woocommerceQuantity?: string; ebayQuantity?: string } = {};
    
    if (formData.masterQuantity !== undefined && formData.masterQuantity !== null) {
      if (formData.shopifyQuantity !== undefined && formData.shopifyQuantity > formData.masterQuantity) {
        errors.shopifyQuantity = `Shopify quantity (${formData.shopifyQuantity}) cannot exceed master quantity (${formData.masterQuantity})`;
      }
      if (formData.woocommerceQuantity !== undefined && formData.woocommerceQuantity > formData.masterQuantity) {
        errors.woocommerceQuantity = `WooCommerce quantity (${formData.woocommerceQuantity}) cannot exceed master quantity (${formData.masterQuantity})`;
      }
      if (formData.ebayQuantity !== undefined && formData.ebayQuantity > formData.masterQuantity) {
        errors.ebayQuantity = `eBay quantity (${formData.ebayQuantity}) cannot exceed master quantity (${formData.masterQuantity})`;
      }
    }
    
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate quantities before submitting
    if (!validateQuantities()) {
      alert('Please fix the validation errors before submitting.');
      setSubmitting(false);
      return;
    }
    
    setSubmitting(true);

    try {
      if (editingProduct) {
        // Update existing product
        const response = await fetch(`/api/products/${editingProduct.id}?userId=default-user`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData),
        });

        const data = await response.json();
        if (data.success) {
          closeModal();
          fetchProducts();
        } else {
          alert(`Error: ${data.error}`);
        }
      } else {
        // Validate platform selection
        if (formData.selectedPlatforms.length === 0) {
          alert('Please select at least one platform to create the product on');
          setSubmitting(false);
          return;
        }

        // Create new product
        const response = await fetch('/api/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...formData,
            userId: 'default-user',
            selectedPlatforms: formData.selectedPlatforms,
          }),
        });

        const data = await response.json();
        if (data.success) {
          console.log('✅ Product created successfully:', data.product);
          console.log('📦 Product quantity:', data.product?.masterQuantity);
          console.log('🔗 Platform mappings:', data.product?.platformMappings);
          
          // Show success message with quantity info
          const quantityInfo = data.product?.masterQuantity !== undefined 
            ? `Quantity: ${data.product.masterQuantity}` 
            : 'Quantity: Not set';
          console.log(`Product created - ${quantityInfo}`);
          
          closeModal();
          // Refresh the product list to show the new product with quantity
          await fetchProducts();
        } else {
          alert(`Error: ${data.error}`);
        }
      }
    } catch (error: any) {
      alert(`Error: ${error.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (product: Product) => {
    if (!confirm(`Are you sure you want to delete "${product.productName}"?`)) {
      return;
    }

    try {
      const response = await fetch(`/api/products/${product.id}?userId=default-user`, {
        method: 'DELETE',
      });

      const data = await response.json();
      if (data.success) {
        fetchProducts();
      } else {
        alert(`Error: ${data.error}`);
      }
    } catch (error: any) {
      alert(`Error: ${error.message}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Products</p>
              <p className="text-2xl font-bold text-gray-900">{stats.totalProducts}</p>
            </div>
            <Package className="w-10 h-10 text-blue-500" />
          </div>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Inventory</p>
              <p className="text-2xl font-bold text-gray-900">{stats.totalInventory.toLocaleString()}</p>
            </div>
            <TrendingUp className="w-10 h-10 text-green-500" />
          </div>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Value</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(stats.totalValue)}</p>
            </div>
            <DollarSign className="w-10 h-10 text-purple-500" />
          </div>
        </div>
      </div>

      {/* Search and Controls */}
      <div className="bg-white rounded-lg shadow p-4">
        <div className="flex items-center space-x-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Search by name, SKU, or barcode..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black placeholder:text-gray-400"
            />
          </div>
          <button
            onClick={async () => {
              // Debug button
              try {
                const response = await fetch('/api/products/debug');
                const data = await response.json();
                if (data.success) {
                  const debugInfo = data.debug;
                  const message = `📊 Debug Information:\n\n` +
                    `Products in Database: ${debugInfo.productCount}\n` +
                    `Connected Platforms: ${debugInfo.platformCount}\n\n` +
                    `${data.message}\n\n` +
                    `Sample Products:\n${debugInfo.sampleProducts.map((p: any) => `- ${p.sku}: ${p.name} (Qty: ${p.quantity})`).join('\n')}\n\n` +
                    `Platforms:\n${debugInfo.platforms.map((p: any) => `- ${p.type}: ${p.name} (Last sync: ${p.lastSync || 'Never'})`).join('\n')}\n\n` +
                    `Check console for full details.`;
                  alert(message);
                  console.log('Full debug info:', debugInfo);
                } else {
                  alert(`Debug failed: ${data.error}`);
                }
              } catch (error: any) {
                alert(`Debug error: ${error.message}`);
                console.error('Debug error:', error);
              }
            }}
            className="px-3 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors text-sm"
            title="Check database status"
          >
            Debug
          </button>
          <button
            onClick={openCreateModal}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center space-x-2"
          >
            <Plus className="w-4 h-4" />
            <span>Create Product</span>
          </button>
          <button
            onClick={fetchProducts}
            disabled={loading}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center space-x-2"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
        {stats.totalProducts === 0 && !loading && (
          <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
            <p className="text-sm text-yellow-800">
              <strong>No products found.</strong> Make sure you have:
            </p>
            <ul className="text-xs text-yellow-700 mt-2 list-disc list-inside space-y-1">
              <li>Connected a platform (Shopify, WooCommerce, or eBay)</li>
              <li>Clicked the "Sync" button on your connected platform</li>
              <li>Products have inventory (quantity &gt; 0) - products with 0 inventory are skipped</li>
            </ul>
          </div>
        )}
      </div>

      {/* Products List */}
      {loading ? (
        <div className="bg-white rounded-lg shadow p-12 text-center">
          <RefreshCw className="w-8 h-8 text-gray-400 animate-spin mx-auto mb-4" />
          <p className="text-gray-500">Loading products...</p>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-12 text-center">
          <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500 text-lg">
            {searchTerm ? 'No products match your search' : 'No products found'}
          </p>
          <p className="text-gray-400 text-sm mt-2">
            {searchTerm ? (
              'Try a different search term'
            ) : (
              <>
                Sync your platforms to import products.
                <br />
                <span className="text-xs mt-1 block">
                  Click the "Sync" button on your connected platform above.
                </span>
              </>
            )}
          </p>
        </div>
      ) : (
        <>
          <div className="bg-white rounded-lg shadow overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Product
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      SKU
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Platforms
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Master Qty
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Shopify Qty
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      WooCommerce Qty
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      eBay Qty
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Price
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Value
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Last Synced
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredProducts.map((product) => (
                    <tr key={product.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>
                          <div className="text-sm font-medium text-gray-900">
                            {product.productName}
                          </div>
                          {product.barcode && (
                            <div className="text-sm text-gray-500">
                              Barcode: {product.barcode}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900 font-mono">{product.centralSku}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center space-x-2">
                          {product.platformMappings.map((mapping, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
                              title={`${mapping.platformType}: ${mapping.externalSku}`}
                            >
                              {getPlatformIcon(mapping.platformType)} {mapping.platformType}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900 font-semibold">
                          {product.masterQuantity.toLocaleString()}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">
                          {getPlatformQuantity(product, 'shopify').toLocaleString()}
                        </div>
                        {getPlatformQuantity(product, 'shopify') === 0 && product.platformMappings.some(m => m.platformType === 'shopify') && (
                          <div className="text-xs text-gray-400">No inventory</div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">
                          {getPlatformQuantity(product, 'woocommerce').toLocaleString()}
                        </div>
                        {getPlatformQuantity(product, 'woocommerce') === 0 && product.platformMappings.some(m => m.platformType === 'woocommerce') && (
                          <div className="text-xs text-gray-400">No inventory</div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">
                          {getPlatformQuantity(product, 'ebay').toLocaleString()}
                        </div>
                        {getPlatformQuantity(product, 'ebay') === 0 && product.platformMappings.some(m => m.platformType === 'ebay') && (
                          <div className="text-xs text-gray-400">No inventory</div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{formatCurrency(product.masterPrice)}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-semibold text-gray-900">
                          {formatCurrency(product.masterQuantity * product.masterPrice)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {formatDate(
                          product.platformMappings[0]?.lastSyncedAt || product.updatedAt
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => openEditModal(product)}
                            className="text-blue-600 hover:text-blue-900 transition-colors"
                            title="Edit product"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(product)}
                            className="text-red-600 hover:text-red-900 transition-colors"
                            title="Delete product"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="bg-white rounded-lg shadow p-4 flex items-center justify-between">
              <div className="text-sm text-gray-700">
                Page {page} of {totalPages}
              </div>
              <div className="flex space-x-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Create/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-xl font-semibold text-gray-900">
                {editingProduct ? 'Edit Product' : 'Create New Product'}
              </h2>
              <button
                onClick={closeModal}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Central SKU <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.centralSku}
                  onChange={(e) => setFormData({ ...formData, centralSku: e.target.value })}
                  disabled={!!editingProduct}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100 text-black placeholder:text-gray-400"
                  placeholder="e.g., PROD-001"
                />
                {editingProduct && (
                  <p className="mt-1 text-xs text-gray-500">SKU cannot be changed after creation</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Product Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.productName}
                  onChange={(e) => setFormData({ ...formData, productName: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black placeholder:text-gray-400"
                  placeholder="Enter product name"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black placeholder:text-gray-400"
                  placeholder="Enter product description"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Barcode
                </label>
                <input
                  type="text"
                  value={formData.barcode}
                  onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black placeholder:text-gray-400"
                  placeholder="Enter barcode"
                />
              </div>

              {/* Platform Selection (only for create mode) */}
              {!editingProduct && availablePlatforms.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Create on Platform(s) <span className="text-red-500">*</span>
                  </label>
                  <div className="flex flex-wrap gap-3">
                    {availablePlatforms.some(p => p.type === 'shopify') && (
                      <label className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.selectedPlatforms.includes('shopify')}
                          onChange={() => togglePlatform('shopify')}
                          className="w-4 h-4 text-green-600 border-gray-300 rounded focus:ring-green-500"
                        />
                        <span className="text-sm text-gray-700">🟢 Shopify</span>
                      </label>
                    )}
                    {availablePlatforms.some(p => p.type === 'woocommerce') && (
                      <label className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.selectedPlatforms.includes('woocommerce')}
                          onChange={() => togglePlatform('woocommerce')}
                          className="w-4 h-4 text-purple-600 border-gray-300 rounded focus:ring-purple-500"
                        />
                        <span className="text-sm text-gray-700">🟣 WooCommerce</span>
                      </label>
                    )}
                  </div>
                  {formData.selectedPlatforms.length === 0 && (
                    <p className="mt-1 text-xs text-red-500">Please select at least one platform</p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    {editingProduct ? 'Master Quantity' : formData.selectedPlatforms.length > 1 ? 'Master Quantity' : 'Quantity'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.masterQuantity}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value) || 0;
                      setFormData({ ...formData, masterQuantity: val });
                      // Re-validate when master quantity changes
                      setTimeout(() => validateQuantities(), 100);
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black placeholder:text-gray-400"
                    placeholder="0"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Price ($)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.masterPrice}
                    onChange={(e) => setFormData({ ...formData, masterPrice: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-black placeholder:text-gray-400"
                    placeholder="0.00"
                  />
                </div>
              </div>

              {/* Platform-specific quantity fields (only when both platforms selected in create mode) */}
              {!editingProduct && formData.selectedPlatforms.length > 1 && (
                <div className="grid grid-cols-2 gap-4 pt-2 border-t">
                  {formData.selectedPlatforms.includes('shopify') && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        <span className="inline-flex items-center">
                          🟢 Shopify Quantity
                        </span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        max={formData.masterQuantity !== undefined ? formData.masterQuantity : undefined}
                        value={formData.shopifyQuantity}
                        onChange={(e) => {
                          const val = parseInt(e.target.value) || 0;
                          setFormData({ ...formData, shopifyQuantity: val });
                          // Clear error when user types
                          if (validationErrors.shopifyQuantity) {
                            setValidationErrors({ ...validationErrors, shopifyQuantity: undefined });
                          }
                          // Validate on change
                          setTimeout(() => validateQuantities(), 100);
                        }}
                        className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-black placeholder:text-gray-400 ${
                          validationErrors.shopifyQuantity ? 'border-red-500' : 'border-gray-300'
                        }`}
                        placeholder="0"
                      />
                      {validationErrors.shopifyQuantity && (
                        <p className="mt-1 text-xs text-red-500">{validationErrors.shopifyQuantity}</p>
                      )}
                    </div>
                  )}
                  {formData.selectedPlatforms.includes('woocommerce') && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        <span className="inline-flex items-center">
                          🟣 WooCommerce Quantity
                        </span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        max={formData.masterQuantity !== undefined ? formData.masterQuantity : undefined}
                        value={formData.woocommerceQuantity}
                        onChange={(e) => {
                          const val = parseInt(e.target.value) || 0;
                          setFormData({ ...formData, woocommerceQuantity: val });
                          // Clear error when user types
                          if (validationErrors.woocommerceQuantity) {
                            setValidationErrors({ ...validationErrors, woocommerceQuantity: undefined });
                          }
                          // Validate on change
                          setTimeout(() => validateQuantities(), 100);
                        }}
                        className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-black placeholder:text-gray-400 ${
                          validationErrors.woocommerceQuantity ? 'border-red-500' : 'border-gray-300'
                        }`}
                        placeholder="0"
                      />
                      {validationErrors.woocommerceQuantity && (
                        <p className="mt-1 text-xs text-red-500">{validationErrors.woocommerceQuantity}</p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Single platform quantity (when only one platform selected in create mode) */}
              {!editingProduct && formData.selectedPlatforms.length === 1 && (
                <div>
                  {formData.selectedPlatforms.includes('shopify') && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        <span className="inline-flex items-center">
                          🟢 Shopify Quantity
                        </span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={formData.shopifyQuantity || formData.masterQuantity}
                        onChange={(e) => {
                          const val = parseInt(e.target.value) || 0;
                          setFormData({ ...formData, shopifyQuantity: val, masterQuantity: val });
                        }}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-gray-900"
                        placeholder="0"
                      />
                    </div>
                  )}
                  {formData.selectedPlatforms.includes('woocommerce') && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        <span className="inline-flex items-center">
                          🟣 WooCommerce Quantity
                        </span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={formData.woocommerceQuantity || formData.masterQuantity}
                        onChange={(e) => {
                          const val = parseInt(e.target.value) || 0;
                          setFormData({ ...formData, woocommerceQuantity: val, masterQuantity: val });
                        }}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-gray-900"
                        placeholder="0"
                      />
                    </div>
                  )}
                </div>
              )}

              {editingProduct && (
                <div className="grid grid-cols-3 gap-4 pt-2 border-t">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      <span className="inline-flex items-center">
                        🟢 Shopify Quantity
                      </span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      max={formData.masterQuantity !== undefined ? formData.masterQuantity : undefined}
                      value={formData.shopifyQuantity}
                      onChange={(e) => {
                        const val = parseInt(e.target.value) || 0;
                        setFormData({ ...formData, shopifyQuantity: val });
                        // Clear error when user types
                        if (validationErrors.shopifyQuantity) {
                          setValidationErrors({ ...validationErrors, shopifyQuantity: undefined });
                        }
                        // Validate on change
                        setTimeout(() => validateQuantities(), 100);
                      }}
                      className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent text-gray-900 ${
                        validationErrors.shopifyQuantity ? 'border-red-500' : 'border-gray-300'
                      }`}
                      placeholder="0"
                    />
                    {validationErrors.shopifyQuantity && (
                      <p className="mt-1 text-xs text-red-500">{validationErrors.shopifyQuantity}</p>
                    )}
                    {!editingProduct.platformMappings.some(m => m.platformType === 'shopify') && (
                      <p className="mt-1 text-xs text-gray-400">Not connected to Shopify</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      <span className="inline-flex items-center">
                        🟣 WooCommerce Quantity
                      </span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      max={formData.masterQuantity !== undefined ? formData.masterQuantity : undefined}
                      value={formData.woocommerceQuantity}
                      onChange={(e) => {
                        const val = parseInt(e.target.value) || 0;
                        setFormData({ ...formData, woocommerceQuantity: val });
                        // Clear error when user types
                        if (validationErrors.woocommerceQuantity) {
                          setValidationErrors({ ...validationErrors, woocommerceQuantity: undefined });
                        }
                        // Validate on change
                        setTimeout(() => validateQuantities(), 100);
                      }}
                      className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-gray-900 ${
                        validationErrors.woocommerceQuantity ? 'border-red-500' : 'border-gray-300'
                      }`}
                      placeholder="0"
                    />
                    {validationErrors.woocommerceQuantity && (
                      <p className="mt-1 text-xs text-red-500">{validationErrors.woocommerceQuantity}</p>
                    )}
                    {!editingProduct.platformMappings.some(m => m.platformType === 'woocommerce') && (
                      <p className="mt-1 text-xs text-gray-400">Not connected to WooCommerce</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      <span className="inline-flex items-center">
                        🔵 eBay Quantity
                      </span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      max={formData.masterQuantity !== undefined ? formData.masterQuantity : undefined}
                      value={formData.ebayQuantity}
                      onChange={(e) => {
                        const val = parseInt(e.target.value) || 0;
                        setFormData({ ...formData, ebayQuantity: val });
                        // Clear error when user types
                        if (validationErrors.ebayQuantity) {
                          setValidationErrors({ ...validationErrors, ebayQuantity: undefined });
                        }
                        // Validate on change
                        setTimeout(() => validateQuantities(), 100);
                      }}
                      className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 ${
                        validationErrors.ebayQuantity ? 'border-red-500' : 'border-gray-300'
                      }`}
                      placeholder="0"
                    />
                    {validationErrors.ebayQuantity && (
                      <p className="mt-1 text-xs text-red-500">{validationErrors.ebayQuantity}</p>
                    )}
                    {!editingProduct.platformMappings.some(m => m.platformType === 'ebay') && (
                      <p className="mt-1 text-xs text-gray-400">Not connected to eBay</p>
                    )}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end space-x-3 pt-4 border-t">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
                >
                  {submitting ? 'Saving...' : editingProduct ? 'Update Product' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

