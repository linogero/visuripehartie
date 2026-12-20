"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

const PAGE_SIZE = 10

export type DonationActivityRow = {
    id: string
    donor: string
    date: string
    amount: string
}

export function DonationActivity({ rows }: { rows: DonationActivityRow[] }) {
    const [page, setPage] = useState(0)
    const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
    const current = Math.min(page, pageCount - 1)
    const visible = rows.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE)

    return (
        <>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Donator</TableHead>
                        <TableHead>Dată</TableHead>
                        <TableHead className="text-right">Sumă</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {visible.map((donation) => (
                        <TableRow key={donation.id}>
                            <TableCell className="font-medium">{donation.donor}</TableCell>
                            <TableCell className="text-slate-500">{donation.date}</TableCell>
                            <TableCell className="text-right">{donation.amount}</TableCell>
                        </TableRow>
                    ))}
                    {rows.length === 0 ? (
                        <TableRow>
                            <TableCell colSpan={3} className="text-slate-500">Nicio donație confirmată.</TableCell>
                        </TableRow>
                    ) : null}
                </TableBody>
            </Table>
            {rows.length > 0 ? (
                <div className="mt-4 flex items-center justify-end gap-2">
                    <Button variant="outline" size="sm" disabled={current === 0} onClick={() => setPage(current - 1)}>
                        Anterioară
                    </Button>
                    {Array.from({ length: pageCount }, (_, index) => (
                        <Button
                            key={index}
                            variant={index === current ? "default" : "outline"}
                            size="sm"
                            onClick={() => setPage(index)}
                            aria-current={index === current ? "page" : undefined}
                        >
                            {index + 1}
                        </Button>
                    ))}
                    <Button variant="outline" size="sm" disabled={current >= pageCount - 1} onClick={() => setPage(current + 1)}>
                        Următoarea
                    </Button>
                </div>
            ) : null}
        </>
    )
}
