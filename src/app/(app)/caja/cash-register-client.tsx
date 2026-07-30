"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Wallet, Lock, Unlock } from "lucide-react";
import type { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { formatMoney } from "@/lib/format";
import {
  openSessionSchema,
  closeSessionSchema,
  type OpenSessionInput,
  type CloseSessionInput,
} from "@/lib/validations/cash-register";
import { openCashSession, closeCashSession } from "@/server/actions/cash-register";

type OpenSession = {
  id: string;
  openedByName: string;
  openedAt: string;
  openingAmount: number;
  currentCashSales: number;
};

type SessionHistory = {
  id: string;
  openedByName: string;
  closedByName: string;
  openedAt: string;
  closedAt: string | null;
  openingAmount: number;
  expectedAmount: number;
  countedAmount: number;
  difference: number;
};

function OpenSessionForm() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm<z.input<typeof openSessionSchema>, unknown, OpenSessionInput>({
    resolver: zodResolver(openSessionSchema),
    defaultValues: { openingAmount: 0 },
  });

  async function onSubmit(values: OpenSessionInput) {
    setIsLoading(true);
    try {
      const result = await openCashSession(values);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Caja abierta");
      router.refresh();
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-3 space-y-0">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
          <Lock className="h-5 w-5" />
        </div>
        <CardTitle className="text-base">Abrir caja</CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="openingAmount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Monto inicial en efectivo</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      {...field}
                      value={field.value as number}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? "Abriendo..." : "Abrir caja"}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

function OpenSessionCard({ session }: { session: OpenSession }) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const expected = session.openingAmount + session.currentCashSales;

  const form = useForm<z.input<typeof closeSessionSchema>, unknown, CloseSessionInput>({
    resolver: zodResolver(closeSessionSchema),
    defaultValues: { countedAmount: 0, notes: "" },
  });

  async function onSubmit(values: CloseSessionInput) {
    setIsLoading(true);
    try {
      const result = await closeCashSession(session.id, values);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Caja cerrada");
      router.refresh();
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader className="flex flex-row items-center gap-3 space-y-0">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Unlock className="h-5 w-5" />
          </div>
          <CardTitle className="text-base">Caja abierta</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p className="text-muted-foreground">
            Abierta por {session.openedByName} el{" "}
            {new Date(session.openedAt).toLocaleString("es")}
          </p>
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div>
              <p className="text-muted-foreground">Monto inicial</p>
              <p className="text-lg font-semibold">{formatMoney(session.openingAmount)}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Ventas en efectivo</p>
              <p className="text-lg font-semibold">{formatMoney(session.currentCashSales)}</p>
            </div>
            <div className="col-span-2 border-t pt-2">
              <p className="text-muted-foreground">Esperado en caja ahora</p>
              <p className="text-2xl font-bold">{formatMoney(expected)}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Cerrar caja</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="countedAmount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Efectivo contado</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        {...field}
                        value={field.value as number}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notas (opcional)</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Observaciones del cierre..." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button
                type="submit"
                variant="destructive"
                className="w-full"
                disabled={isLoading}
              >
                {isLoading ? "Cerrando..." : "Cerrar caja"}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}

export function CashRegisterClient({
  openSession,
  history,
}: {
  openSession: OpenSession | null;
  history: SessionHistory[];
}) {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Wallet className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Caja</h1>
          <p className="text-muted-foreground">Apertura y cierre de turno de caja.</p>
        </div>
      </div>

      {openSession ? <OpenSessionCard session={openSession} /> : <OpenSessionForm />}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Historial de cierres</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Turno</TableHead>
                  <TableHead className="hidden sm:table-cell">Esperado</TableHead>
                  <TableHead>Contado</TableHead>
                  <TableHead>Diferencia</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="py-6 text-center text-muted-foreground">
                      Sin cierres de caja todavía.
                    </TableCell>
                  </TableRow>
                )}
                {history.map((session) => (
                  <TableRow key={session.id}>
                    <TableCell>
                      <p className="text-sm leading-tight">
                        {session.closedAt ? new Date(session.closedAt).toLocaleString("es") : "—"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {session.openedByName} → {session.closedByName}
                      </p>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      {formatMoney(session.expectedAmount)}
                    </TableCell>
                    <TableCell>{formatMoney(session.countedAmount)}</TableCell>
                    <TableCell
                      className={
                        session.difference === 0
                          ? "text-muted-foreground"
                          : session.difference > 0
                            ? "font-medium text-success"
                            : "font-medium text-destructive"
                      }
                    >
                      {session.difference > 0 ? "+" : ""}
                      {formatMoney(session.difference)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
