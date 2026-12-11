# Graphical Editor for RFC 8345 as VSCode Extension

***
WARNING : WORK IN PROGRESS
***

This vscode extension aims to provide a visual / graphical editor of YAML files that respects Data models for describing Network Topologies :

    * [RFC 8345](https://www.rfc-editor.org/info/rfc8345/),
    * [RFC 8346](https://www.rfc-editor.org/info/rfc8346/)
        - As of 2026-12-11, only subnets are really developped and tested.
    * [RFC 8944](https://www.rfc-editor.org/info/rfc8944/)
        - As of 2026-12-11, only VLANs are really developped and tested.

More RFC may be implemented in a later time.

## Graph to YAML

Double-click a node or link in the graphical editor to open the YAML document
and select the corresponding object.

## VLAN overlay

For networks with RFC 8944 termination points containing `port-vlan-id`, the
toolbar's VLAN selector highlights nodes with a port in that VLAN and links
attached to those ports. Other graph elements are dimmed. Trunk links without
an explicit `port-vlan-id` are not inferred to carry a VLAN.

Link endpoints display their termination-point ID with the `port-vlan-id`
(for example, `Gi0/1 · VLAN 20`) or `T` for a `dot1q` trunk.

## Visual annotations

Node appearance and canvas position are stored in a sidecar file named
`<topology>.annote.json`. Node positions are saved after dragging a node or
running the layout action, and restored when the topology is opened again. The
node appearance dialog also supports built-in SVG device icons and placing the
node name above, below, to either side, or at a corner of the node. Icon artwork
is defined in `src/nodeIcons.ts`.

```json
  {
    "version": 1,
    "networks": {
      "core-net": {
        "nodes": {
          "node-1": {
            "icon": "router",
            "labelPosition": "top-right",
            "position": { "x": 320, "y": 180 }
          }
        }
      }
    }
  }
```

s
