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

Use the graph toolbar to zoom in or out, center the graph in view, or arrange
the nodes in the default layout.

## Multiple network layers

Create separate network entries for each VRF or VLAN, then select a network
from the network list to edit its topology. Use **L2 / L3…** to set its RFC
8346/RFC 8944 network type and attributes. In the same dialog, select its
underlying networks to create RFC 8345 `supporting-network` relationships.
Network types and supporting layers are shown in the network list.
One physical RFC 8345 network can be selected as the supporting network of
multiple L2/VLAN and L3/VRF networks. **L2 / L3…** also shows the reverse list
of every network that references the selected network.

## Interfaces and links

New nodes are created without termination points, so an initial topology can
be modeled without defining interfaces. To create a link between two nodes,
select both nodes and use **+ Lien entre 2 nœuds sélectionnés**. Each endpoint
can connect directly to its node or to an existing interface; interfaces are
optional in the link dialog. Select a node and use **+ Interface (TP)** to add a
termination point with a custom `tp-id` whenever interface-level detail is
needed. Interfaces are displayed as rectangular ports attached to their node,
and links with selected interfaces terminate on those ports. Drag a node to
move it, or drag an interface inside its node to rearrange the connected links;
interface positions are saved in the `.annote.json` sidecar. Nodes expand as
needed to contain their interfaces. The graph layout separates nodes to avoid
overlaps.

Select a node and use the **Layer 3** and **Layer 2** tabs in the properties
panel to edit each termination point's corresponding attributes.

To model a routed sub-interface, select its node in the L3 network and use
**+ Sub-interface**. Choose the supporting L2 network, node, and physical
termination point, then enter the sub-interface ID and optional IP address.
The editor creates the RFC 8345 `supporting-network`, `supporting-node`, and
`supporting-termination-point` references; the graph labels the sub-interface
with its underlying physical interface.

When adding a node to an L2 or L3 network while another network already has
nodes, the node dependency dialog opens so you can link it to one or more
existing nodes and termination points. Cancel to leave it unlinked. To change
these references later, select the node and use **Interfaces et références
aux couches…** in the properties panel.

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
