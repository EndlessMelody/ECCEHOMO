import {validateManifest} from '../sdk/index.mjs'

export const manifest = validateManifest({
  id: 'independent.inventory',
  name: 'Kiểm kê cấu trúc',
  version: '1.0.0',
  apiVersion: 1,
  activationEvents: [
    'onCommand:independent.inventory.count',
    'onView:independent.inventory.overview',
  ],
  capabilities: ['narrative.read'],
  contributes: {
    commands: [{id: 'independent.inventory.count', title: 'Đếm nút trong đồ thị'}],
    views: [{id: 'independent.inventory.overview', title: 'Kiểm kê cấu trúc', dock: 'right'}],
  },
})

export default manifest