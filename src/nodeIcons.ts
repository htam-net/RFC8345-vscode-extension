export const NODE_ICONS = {
    router: {
        label: 'Router',
        file: 'router.svg'
    },
    switch: {
        label: 'Switch',
        file: 'switch.svg'
    },
    firewall: {
        label: 'Firewall',
        file: 'firewall.svg'
    },
    server: {
        label: 'Server',
        file: 'server.svg'
    },
    cloud: {
        label: 'Cloud',
        file: 'cloud.svg'
    },
    'pe-router': {
        label: 'PE router',
        file: 'pe-router.svg'
    },
    'p-router': {
        label: 'P Router',
        file: 'p-router.svg'
    },
    'route-reflector': {
        label: 'Route Reflector',
        file: 'route-reflector.svg'
    },
    'leaf-switch': {
        label: 'Leaf switch',
        file: 'leaf.svg'
    },
    'spine-switch': {
        label: 'Spine switch',
        file: 'spine.svg'
    },
    computer: {
        label: 'Computer',
        file: 'computer.svg'
    },
    camera: {
        label: 'Camera',
        file: 'camera.svg'
    }
} as const;

export type NodeIconId = keyof typeof NODE_ICONS;

export const NODE_LABEL_POSITIONS = [
    'center',
    'top',
    'bottom',
    'left',
    'right',
    'top-left',
    'top-right',
    'bottom-left',
    'bottom-right'
] as const;

export type NodeLabelPosition = (typeof NODE_LABEL_POSITIONS)[number];
