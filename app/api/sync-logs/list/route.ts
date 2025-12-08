import { NextRequest, NextResponse } from 'next/server';
import { findSyncLogsByUser } from '@/lib/db/sync-logs';

export async function GET(request: NextRequest) {
  try {
    const userId = request.nextUrl.searchParams.get('userId') || 'default-user';
    const platformId = request.nextUrl.searchParams.get('platformId') ?? undefined;
    const limit = parseInt(request.nextUrl.searchParams.get('limit') || '20');

    const logs = await findSyncLogsByUser(userId, { platformId, limit });

    return NextResponse.json({
      success: true,
      logs: logs.map((log) => ({
        id: log.id,
        platformId: log.platformId,
        platformType: log.platformType,
        syncType: log.syncType,
        status: log.status,
        itemsProcessed: log.itemsProcessed,
        itemsCreated: log.itemsCreated,
        itemsUpdated: log.itemsUpdated,
        itemsFailed: log.itemsFailed,
        errorMessage: log.errorMessage,
        startedAt: log.startedAt,
        completedAt: log.completedAt,
        duration: log.duration,
      })),
    });
  } catch (error: any) {
    console.error('List sync logs error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to list sync logs' },
      { status: 500 }
    );
  }
}


