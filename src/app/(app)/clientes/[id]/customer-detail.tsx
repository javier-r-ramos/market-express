"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { ArrowLeft, Wallet, Pencil } from "lucide-react";
import type { z } from "zod";
import type { Role } from "@prisma/client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  paymentSchema,
  adjustBalanceSchema,
  type PaymentInput,
  type AdjustBalanceInput,
} from "@/lib/validations/customer";
import { registerPayment, adjustCustomerBalance } from "@/server/actions/customers";

type Customer = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  balance: number;
  active: boolean;
};

type Sale = {
  id: string;
  createdAt: string;
  total: number;
  status: "COMPLETED" | "CANCELLED";
  itemCount: number;
};

type Payment = {
  id: string;
  createdAt: string;
  amount: number;
  note: string | null;
  userName: string;
};

function AdjustBalanceDialog({
  customerId,
  currentBalance,
  open,
  onOpenChange,
}: {
  customerId: string;
  currentBalance: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm<z.input<typeof adjustBalanceSchema>, unknown, AdjustBalanceInput>({
    resolver: zodResolver(adjustBalanceSchema),
    defaultValues: { newBalance: currentBalance, note: "" },
  });

  async function onSubmit(values: AdjustBalanceInput) {
    setIsLoading(true);
    try {
      const result = await adjustCustomerBalance(customerId, values.newBalance, values.note);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Saldo actualizado");
      onOpenChange(false);
      router.refresh();
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) form.reset({ newBalance: currentBalance, note: "" });
        onOpenChange(o);
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Editar saldo pendiente</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="newBalance"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nuevo saldo</FormLabel>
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
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Motivo del ajuste</FormLabel>
                  <FormControl>
                    <Input placeholder="Ej. corrección de error de registro" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isLoading}>
                {isLoading ? "Guardando..." : "Guardar"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

export function CustomerDetail({
  customer,
  sales,
  payments,
  role,
}: {
  customer: Customer;
  sales: Sale[];
  payments: Payment[];
  role: Role;
}) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);

  const form = useForm<z.input<typeof paymentSchema>, unknown, PaymentInput>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { amount: 0, note: "" },
  });

  async function onSubmit(values: PaymentInput) {
    setIsLoading(true);
    try {
      const result = await registerPayment(customer.id, values);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Abono registrado");
      form.reset({ amount: 0, note: "" });
      router.refresh();
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <Link href="/clientes" className="flex items-center gap-1 text-sm text-muted-foreground">
        <ArrowLeft className="h-4 w-4" />
        Volver a clientes
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{customer.name}</h1>
          <p className="mt-1 text-muted-foreground">
            {customer.phone ?? "Sin teléfono"} · {customer.address ?? "Sin dirección"}
          </p>
        </div>
        <Badge variant={customer.active ? "success" : "destructive"}>
          {customer.active ? "Activo" : "Inactivo"}
        </Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-warning/15 text-warning">
                <Wallet className="h-5 w-5" />
              </div>
              <CardTitle className="text-base">Saldo pendiente (fiado)</CardTitle>
            </div>
            {role === "ADMIN" && (
              <Button
                variant="ghost"
                size="icon-sm"
                title="Editar saldo"
                onClick={() => setAdjustOpen(true)}
              >
                <Pencil className="h-4 w-4" />
              </Button>
            )}
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{formatMoney(customer.balance)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Registrar abono</CardTitle>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
                <div className="flex gap-2">
                  <FormField
                    control={form.control}
                    name="amount"
                    render={({ field }) => (
                      <FormItem className="flex-1">
                        <FormControl>
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            placeholder="Monto"
                            {...field}
                            value={field.value as number}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button type="submit" disabled={isLoading}>
                    {isLoading ? "Guardando..." : "Abonar"}
                  </Button>
                </div>
                <FormField
                  control={form.control}
                  name="note"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Input placeholder="Nota (opcional)" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Ventas al fiado</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead className="hidden sm:table-cell">Productos</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sales.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="py-6 text-center text-muted-foreground">
                      Sin ventas al fiado todavía.
                    </TableCell>
                  </TableRow>
                )}
                {sales.map((sale) => (
                  <TableRow key={sale.id} className={sale.status === "CANCELLED" ? "opacity-50" : ""}>
                    <TableCell className="text-muted-foreground">
                      {new Date(sale.createdAt).toLocaleString("es")}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">{sale.itemCount}</TableCell>
                    <TableCell className="font-medium">{formatMoney(sale.total)}</TableCell>
                    <TableCell>
                      <Badge variant={sale.status === "COMPLETED" ? "success" : "destructive"}>
                        {sale.status === "COMPLETED" ? "Completada" : "Anulada"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Historial de abonos</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Monto</TableHead>
                  <TableHead className="hidden sm:table-cell">Registrado por</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="py-6 text-center text-muted-foreground">
                      Sin abonos registrados todavía.
                    </TableCell>
                  </TableRow>
                )}
                {payments.map((payment) => (
                  <TableRow key={payment.id}>
                    <TableCell>
                      <p className="text-sm leading-tight">
                        {new Date(payment.createdAt).toLocaleString("es")}
                      </p>
                      {payment.note && (
                        <p className="text-xs text-muted-foreground">{payment.note}</p>
                      )}
                    </TableCell>
                    <TableCell className="font-medium text-success">
                      {formatMoney(payment.amount)}
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground sm:table-cell">
                      {payment.userName}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {role === "ADMIN" && (
        <AdjustBalanceDialog
          customerId={customer.id}
          currentBalance={customer.balance}
          open={adjustOpen}
          onOpenChange={setAdjustOpen}
        />
      )}
    </div>
  );
}
