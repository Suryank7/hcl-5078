package com.example.inventory.order.domain;

import com.example.inventory.commons.api.BusinessException;
import com.example.inventory.order.enums.OrderStatus;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class OrderStateMachineTest {

    @Test
    void allowsTheDocumentedTransitions() {
        assertThat(OrderStateMachine.canTransition(OrderStatus.PENDING_STOCK, OrderStatus.CONFIRMED)).isTrue();
        assertThat(OrderStateMachine.canTransition(OrderStatus.PENDING_STOCK, OrderStatus.REJECTED)).isTrue();
        assertThat(OrderStateMachine.canTransition(OrderStatus.CONFIRMED, OrderStatus.PROCESSING)).isTrue();
        assertThat(OrderStateMachine.canTransition(OrderStatus.CONFIRMED, OrderStatus.CANCELLED)).isTrue();
        assertThat(OrderStateMachine.canTransition(OrderStatus.PROCESSING, OrderStatus.SHIPPED)).isTrue();
        assertThat(OrderStateMachine.canTransition(OrderStatus.PROCESSING, OrderStatus.CANCELLED)).isTrue();
        assertThat(OrderStateMachine.canTransition(OrderStatus.SHIPPED, OrderStatus.DELIVERED)).isTrue();
    }

    @Test
    void rejectsTransitionsThatBypassReservationOrFulfilment() {
        assertThat(OrderStateMachine.canTransition(OrderStatus.PENDING_STOCK, OrderStatus.SHIPPED)).isFalse();
        assertThat(OrderStateMachine.canTransition(OrderStatus.CONFIRMED, OrderStatus.SHIPPED)).isFalse();
        assertThat(OrderStateMachine.canTransition(OrderStatus.CONFIRMED, OrderStatus.PENDING_STOCK)).isFalse();
        assertThat(OrderStateMachine.canTransition(OrderStatus.DELIVERED, OrderStatus.CANCELLED)).isFalse();
        assertThat(OrderStateMachine.canTransition(OrderStatus.CANCELLED, OrderStatus.CONFIRMED)).isFalse();
        assertThat(OrderStateMachine.canTransition(OrderStatus.REJECTED, OrderStatus.CONFIRMED)).isFalse();
        assertThat(OrderStateMachine.canTransition(OrderStatus.SHIPPED, OrderStatus.CANCELLED)).isFalse();
    }

    @Test
    void invalidTransitionRaisesConflict() {
        assertThatThrownBy(() -> OrderStateMachine.assertTransition(OrderStatus.DELIVERED, OrderStatus.CANCELLED))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getCode()).isEqualTo("INVALID_ORDER_STATE"));
    }
}
