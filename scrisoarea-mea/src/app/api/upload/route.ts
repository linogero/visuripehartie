import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { NextResponse } from 'next/server';
import prisma from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function POST(request: Request): Promise<NextResponse> {
    const body = (await request.json()) as HandleUploadBody;

    try {
        const jsonResponse = await handleUpload({
            body,
            request,
            onBeforeGenerateToken: async () => {
                const session = await getSession();
                if (!session) {
                    throw new Error('Unauthorized');
                }

                if (session.role === "PARTNER") {
                    const active = session.emailVerified && session.institutionId && await prisma.institution.findFirst({
                        where: { id: session.institutionId, verified: true, disabledAt: null },
                        select: { id: true },
                    });
                    if (!active) throw new Error("Instituția nu are acces la încărcări.");
                }

                if (session.role !== "PARTNER" && session.role !== "ADMIN") {
                    throw new Error("Acces restricționat.");
                }

                return {
                    allowedContentTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/quicktime', 'video/webm'],
                    tokenPayload: JSON.stringify({
                        userId: session.id,
                        role: session.role
                    }),
                };
            },
            onUploadCompleted: async () => {},
        });

        return NextResponse.json(jsonResponse);
    } catch (error) {
        return NextResponse.json(
            { error: (error as Error).message },
            { status: 400 },
        );
    }
}
