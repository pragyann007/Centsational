import React from 'react';
import { Modal } from 'react-native';

import { CategoriesScreen } from '@/screens/categories';

interface CategoryManagerSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function CategoryManagerSheet({ visible, onClose }: CategoryManagerSheetProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}>
      <CategoriesScreen embedded onClose={onClose} />
    </Modal>
  );
}
