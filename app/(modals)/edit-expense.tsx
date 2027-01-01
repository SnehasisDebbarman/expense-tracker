import CustomAddExpense from '@/src/components/CustomAddExpense';
import { getExpenseById, updateExpense, deleteExpense, type Expense } from '@/src/db/expenses';
import { globalEventEmitter } from '@/src/utils/EventEmitter';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import React, { useEffect, useState } from 'react';

export default function EditExpenseScreen() {
    const router = useRouter();
    const { id } = useLocalSearchParams<{ id: string }>();
    const [loading, setLoading] = useState(Boolean(id));
    const [expense, setExpense] = useState<Expense | null>(null);

    useEffect(() => {
        if (id) {
            getExpenseById(Number(id)).then(exp => {
                setExpense(exp ?? null);
                setLoading(false);
            }).catch(() => setLoading(false));
        }
    }, [id]);

    const handleClose = () => {
        if (router.canGoBack()) {
            router.back();
        } else {
            router.replace('/');
        }
    };

    const handleSubmit = async (updated: Expense) => {
        if (!expense) return;
        await updateExpense({ ...expense, ...updated });
        globalEventEmitter.emit('expenseAdded');
        handleClose();
    };

    if (loading) return <Text>Loading…</Text>;
    if (!expense) return <View><Text>Transaction not found.</Text><Button onPress={handleClose}>Back</Button></View>;

    return (
        <CustomAddExpense
            visible={true}
            onClose={handleClose}
            onSubmit={handleSubmit}
            initialValues={expense}
            onDelete={() => Alert.alert('Delete transaction?', 'This cannot be undone.', [
                {text:'Cancel', style:'cancel'},
                {text:'Delete', style:'destructive', onPress:async()=>{
                    try{await deleteExpense(expense.id!);globalEventEmitter.emit('expenseAdded');handleClose();}
                    catch{Alert.alert('Unable to delete');}
                }},
            ])}
        />
    );
}
