import { findProductBySku, findProductByBarcode } from '@/lib/db/products';
import type { ProductRow } from '@/types/database';

/**
 * Phase 2: Auto-matching utility for products
 * Matches external products to central products by SKU and/or barcode
 */

export interface MatchResult {
  product: ProductRow | null;
  matchType: 'sku' | 'barcode' | 'both' | 'none';
  confidence: 'high' | 'medium' | 'low';
  reason?: string;
}

/**
 * Auto-match external product to central product
 * Priority: SKU match > Barcode match > No match
 * 
 * @param userId - User ID
 * @param externalSku - SKU from external platform
 * @param externalBarcode - Barcode from external platform
 * @returns MatchResult with matched product or null
 */
export async function autoMatchProduct(
  userId: string,
  externalSku?: string,
  externalBarcode?: string
): Promise<MatchResult> {
  // Case 1: Both SKU and barcode provided - try both
  if (externalSku && externalBarcode) {
    const skuMatch = await findProductBySku(externalSku.trim(), userId);
    const barcodeMatch = await findProductByBarcode(externalBarcode.trim(), userId);
    
    // High confidence: Both match the same product
    if (skuMatch && barcodeMatch && skuMatch.id === barcodeMatch.id) {
      return {
        product: skuMatch,
        matchType: 'both',
        confidence: 'high',
        reason: 'Matched by SKU and barcode to same product',
      };
    }
    
    // Medium confidence: SKU matches
    if (skuMatch) {
      return {
        product: skuMatch,
        matchType: 'sku',
        confidence: 'high',
        reason: 'Matched by SKU',
      };
    }
    
    // Medium confidence: Barcode matches
    if (barcodeMatch) {
      return {
        product: barcodeMatch,
        matchType: 'barcode',
        confidence: 'medium',
        reason: 'Matched by barcode (SKU mismatch)',
      };
    }
    
    // No match
    return {
      product: null,
      matchType: 'none',
      confidence: 'low',
      reason: 'No matching product found by SKU or barcode',
    };
  }
  
  // Case 2: Only SKU provided
  if (externalSku) {
    const skuMatch = await findProductBySku(externalSku.trim(), userId);
    if (skuMatch) {
      return {
        product: skuMatch,
        matchType: 'sku',
        confidence: 'high',
        reason: 'Matched by SKU',
      };
    }
    return {
      product: null,
      matchType: 'none',
      confidence: 'low',
      reason: 'No matching product found by SKU',
    };
  }
  
  // Case 3: Only barcode provided
  if (externalBarcode) {
    const barcodeMatch = await findProductByBarcode(externalBarcode.trim(), userId);
    if (barcodeMatch) {
      return {
        product: barcodeMatch,
        matchType: 'barcode',
        confidence: 'medium',
        reason: 'Matched by barcode',
      };
    }
    return {
      product: null,
      matchType: 'none',
      confidence: 'low',
      reason: 'No matching product found by barcode',
    };
  }
  
  // Case 4: No SKU or barcode
  return {
    product: null,
    matchType: 'none',
    confidence: 'low',
    reason: 'No SKU or barcode provided for matching',
  };
}

/**
 * Determine mapping status and reason
 */
export function determineMappingStatus(
  matchResult: MatchResult,
  hasSku: boolean,
  hasBarcode: boolean
): { status: 'mapped' | 'unmapped' | 'pending'; reason?: string } {
  if (matchResult.product) {
    return {
      status: 'mapped',
      reason: matchResult.reason,
    };
  }
  
  if (!hasSku && !hasBarcode) {
    return {
      status: 'unmapped',
      reason: 'No SKU or barcode available for matching',
    };
  }
  
  if (!hasSku) {
    return {
      status: 'unmapped',
      reason: 'No SKU available (barcode only may not be sufficient)',
    };
  }
  
  return {
    status: 'unmapped',
    reason: matchResult.reason || 'No matching product found',
  };
}


