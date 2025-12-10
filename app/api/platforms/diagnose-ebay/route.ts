import { NextRequest, NextResponse } from 'next/server';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { findPlatformsByUser } from '@/lib/db/platforms';

/**
 * Diagnostic endpoint to identify why eBay platforms aren't showing
 * Usage: GET /api/platforms/diagnose-ebay?userId=default-user
 */
export async function GET(request: NextRequest) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json({
        error: 'Supabase not configured',
        details: 'Please configure Supabase environment variables'
      }, { status: 500 });
    }

    const userId = request.nextUrl.searchParams.get('userId') || 'default-user';

    const diagnostics: any = {
      queryUserId: userId,
      timestamp: new Date().toISOString(),
      issues: [],
      fixes: [],
      data: {},
    };

    // 1. Check all platforms in database
    const { data: allPlatforms, error: allError } = await supabase!
      .from('platforms')
      .select('*')
      .order('created_at', { ascending: false });

    if (allError) {
      diagnostics.issues.push(`Database query error: ${allError.message}`);
      return NextResponse.json({ diagnostics }, { status: 500 });
    }

    diagnostics.data.allPlatforms = (allPlatforms || []).map(p => ({
      id: p.id,
      userId: p.user_id,
      platformType: p.platform_type,
      platformName: p.platform_name,
      isConnected: p.is_connected,
      createdAt: p.created_at,
    }));

    // 2. Check specifically for eBay platforms
    const ebayPlatforms = (allPlatforms || []).filter(p => 
      p.platform_type?.toLowerCase() === 'ebay'
    );

    diagnostics.data.ebayPlatforms = ebayPlatforms.map(p => ({
      id: p.id,
      userId: p.user_id,
      platformType: p.platform_type,
      platformName: p.platform_name,
      isConnected: p.is_connected,
      createdAt: p.created_at,
      userIdMatches: p.user_id === userId,
    }));

    // 3. Check for userId mismatches
    const mismatchedPlatforms = ebayPlatforms.filter(p => p.user_id !== userId);
    if (mismatchedPlatforms.length > 0) {
      diagnostics.issues.push(
        `Found ${mismatchedPlatforms.length} eBay platform(s) with different userId. ` +
        `Platforms saved with userId: "${mismatchedPlatforms[0].user_id}" but querying for: "${userId}"`
      );
      diagnostics.fixes.push({
        issue: 'UserId mismatch',
        solution: `Update platforms to use userId "${userId}"`,
        sql: `UPDATE platforms SET user_id = '${userId}' WHERE platform_type = 'ebay' AND user_id != '${userId}';`,
        platforms: mismatchedPlatforms.map(p => ({
          id: p.id,
          currentUserId: p.user_id,
          platformName: p.platform_name,
        })),
      });
    }

    // 4. Check for case sensitivity issues
    const caseIssues = ebayPlatforms.filter(p => p.platform_type !== 'ebay');
    if (caseIssues.length > 0) {
      diagnostics.issues.push(
        `Found ${caseIssues.length} eBay platform(s) with incorrect case. ` +
        `Expected: 'ebay', Found: '${caseIssues[0].platform_type}'`
      );
      diagnostics.fixes.push({
        issue: 'Platform type case mismatch',
        solution: 'Update platform_type to lowercase "ebay"',
        sql: `UPDATE platforms SET platform_type = 'ebay' WHERE LOWER(platform_type) = 'ebay' AND platform_type != 'ebay';`,
      });
    }

    // 5. Check what findPlatformsByUser returns
    try {
      const userPlatforms = await findPlatformsByUser(userId);
      diagnostics.data.userPlatforms = userPlatforms.map(p => ({
        id: p.id,
        userId: p.userId,
        platformType: p.platformType,
        platformName: p.platformName,
        isConnected: p.isConnected,
      }));

      const ebayInUserPlatforms = userPlatforms.filter(p => p.platformType === 'ebay');
      if (ebayInUserPlatforms.length === 0 && ebayPlatforms.length > 0) {
        diagnostics.issues.push(
          `eBay platforms exist in database but findPlatformsByUser('${userId}') returns 0 eBay platforms`
        );
      }
    } catch (queryError: any) {
      diagnostics.issues.push(`Error calling findPlatformsByUser: ${queryError.message}`);
    }

    // 6. Check unique userIds in database
    const uniqueUserIds = [...new Set((allPlatforms || []).map(p => p.user_id))];
    diagnostics.data.uniqueUserIds = uniqueUserIds;
    
    if (!uniqueUserIds.includes(userId) && allPlatforms && allPlatforms.length > 0) {
      diagnostics.issues.push(
        `Querying with userId "${userId}" but database contains platforms with userIds: ${uniqueUserIds.join(', ')}`
      );
    }

    // 7. Summary
    diagnostics.summary = {
      totalPlatforms: allPlatforms?.length || 0,
      totalEbayPlatforms: ebayPlatforms.length,
      ebayPlatformsForUserId: ebayPlatforms.filter(p => p.user_id === userId).length,
      userPlatformsCount: diagnostics.data.userPlatforms?.length || 0,
      hasIssues: diagnostics.issues.length > 0,
      recommendedAction: diagnostics.issues.length > 0 
        ? 'Review issues and apply fixes below'
        : 'No issues found. Check frontend code or browser console.',
    };

    return NextResponse.json({
      success: true,
      diagnostics,
    });
  } catch (error: any) {
    console.error('Diagnose eBay error:', error);
    return NextResponse.json({
      success: false,
      error: error.message || 'Failed to diagnose',
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined,
    }, { status: 500 });
  }
}

