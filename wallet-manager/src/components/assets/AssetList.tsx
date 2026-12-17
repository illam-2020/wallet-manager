import { useState } from "react";
import { cn, formatCurrency } from "../../lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/Card";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { Select } from "../ui/Select";
import { Badge } from "../ui/Badge";
import { Avatar } from "../ui/Avatar";
import { Sheet } from "../ui/Sheet";
import { ASSET_TYPES, type Asset, type AssetType } from "../../types";

interface AssetListProps {
  assets: Asset[];
  totalValue: number;
  onAddAsset: (data: Omit<Asset, "id" | "createdAt" | "updatedAt" | "syncedAt" | "deletedAt">) => void;
  onEditAsset: (asset: Asset) => void;
  onDeleteAsset: (id: string) => void;
}

export function AssetList({ assets, totalValue, onAddAsset, onEditAsset, onDeleteAsset }: AssetListProps) {
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [showAddAsset, setShowAddAsset] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<Asset | null>(null);

  // Group assets by type
  const groupedAssets = assets.reduce((acc, asset) => {
    if (!acc[asset.type]) acc[asset.type] = [];
    acc[asset.type].push(asset);
    return acc;
  }, {} as Record<AssetType, Asset[]>);

  return (
    <div className="space-y-5">
      {/* Total Assets Card */}
      <Card className="bg-gradient-to-br from-emerald-600 to-emerald-700 border-0 text-white overflow-hidden">
        <CardContent className="p-6 pt-8 pb-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <p className="text-emerald-100 text-sm font-medium">Total Asset Value</p>
              <p className="text-4xl font-bold tracking-tight mt-1">{formatCurrency(totalValue)}</p>
            </div>
            <div className="text-right">
              <p className="text-emerald-100 text-sm">Assets</p>
              <p className="text-2xl font-bold mt-1">{assets.length}</p>
            </div>
          </div>
          
          <Button 
            variant="secondary" 
            size="sm" 
            onClick={() => setShowAddAsset(true)}
            className="bg-white/20 text-white border-white/30 hover:bg-white/30"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Add Asset
          </Button>
        </CardContent>
      </Card>

      {/* Assets by Type */}
      {assets.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <svg className="w-16 h-16 mx-auto text-surface-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
            <h3 className="text-lg font-medium text-surface-900">No assets yet</h3>
            <p className="text-surface-500 mt-1">Add your bank accounts, investments, property, and other assets</p>
            <Button onClick={() => setShowAddAsset(true)} className="mt-4" size="sm">
              Add Asset
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {ASSET_TYPES.map(type => {
            const typeAssets = groupedAssets[type.value] || [];
            if (typeAssets.length === 0) return null;
            
            const typeTotal = typeAssets.reduce((sum, a) => sum + a.value, 0);
            
            return (
              <Card key={type.value}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <span className="text-2xl">{type.icon}</span>
                      {type.label}
                    </CardTitle>
                    <Badge variant="primary">{formatCurrency(typeTotal)}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="space-y-2">
                    {typeAssets.map(asset => (
                      <div key={asset.id} className="p-3 bg-surface-50 rounded-xl flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-white border border-surface-200 flex items-center justify-center text-xl">
                            {type.icon}
                          </div>
                          <div>
                            <p className="font-medium text-surface-900">{asset.name}</p>
                            {asset.institution && (
                              <p className="text-sm text-surface-500">{asset.institution}</p>
                            )}
                            {asset.note && (
                              <p className="text-xs text-surface-400 mt-0.5 line-clamp-1">{asset.note}</p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono font-semibold text-emerald-600">{formatCurrency(asset.value)}</span>
                          <Button variant="ghost" size="sm" onClick={() => setEditingAsset(asset)}>
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                          </Button>
                          <Button variant="ghost" size="sm" className="text-red-600" onClick={() => setShowDeleteConfirm(asset)}>
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Edit Asset Sheet */}
      <Sheet
        open={!!editingAsset}
        onClose={() => setEditingAsset(null)}
        title="Edit Asset"
        maxHeight="80vh"
      >
        {editingAsset && (
          <AssetForm
            asset={editingAsset}
            onSubmit={(data) => {
              onEditAsset({ ...editingAsset, ...data });
              setEditingAsset(null);
            }}
            onClose={() => setEditingAsset(null)}
          />
        )}
      </Sheet>

      {/* Add Asset Sheet */}
      <Sheet
        open={showAddAsset}
        onClose={() => setShowAddAsset(false)}
        title="Add Asset"
        maxHeight="80vh"
      >
        <AssetForm
          onSubmit={(data) => {
            onAddAsset(data);
            setShowAddAsset(false);
          }}
          onClose={() => setShowAddAsset(false)}
        />
      </Sheet>

      {/* Delete Confirm */}
      <Sheet
        open={!!showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(null)}
        title="Delete Asset?"
        description={showDeleteConfirm ? `${showDeleteConfirm.name} · ${formatCurrency(showDeleteConfirm.value)}` : undefined}
        maxHeight="50vh"
      >
        {showDeleteConfirm && (
          <div className="space-y-4">
            <p className="text-sm text-surface-600">
              This will remove the asset from your portfolio. This cannot be undone.
            </p>
            <div className="flex gap-3">
              <Button variant="secondary" className="flex-1" onClick={() => setShowDeleteConfirm(null)}>
                Cancel
              </Button>
              <Button variant="danger" className="flex-1" onClick={() => { onDeleteAsset(showDeleteConfirm.id); setShowDeleteConfirm(null); }}>
                Delete
              </Button>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}

interface AssetFormProps {
  asset?: Asset;
  onSubmit: (data: Omit<Asset, "id" | "createdAt" | "updatedAt" | "syncedAt" | "deletedAt">) => void;
  onClose: () => void;
}

function AssetForm({ asset, onSubmit, onClose }: AssetFormProps) {
  const isEditing = !!asset;
  const [name, setName] = useState(asset?.name || "");
  const [type, setType] = useState<AssetType>(asset?.type || "bank");
  const [value, setValue] = useState(asset ? String(asset.value) : "");
  const [institution, setInstitution] = useState(asset?.institution || "");
  const [note, setNote] = useState(asset?.note || "");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !value) return;
    
    onSubmit({
      name: name.trim(),
      type,
      value: Number(value),
      institution: institution.trim() || undefined,
      note: note.trim() || undefined
    });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="p-5 space-y-4">
      <Input label="Asset Name" value={name} onChange={e => setName(e.target.value)} placeholder="e.g., Savings Account, Stock Portfolio" required />
      
      <Select
        label="Asset Type"
        value={type}
        onChange={e => setType(e.target.value as AssetType)}
        options={ASSET_TYPES.map(t => ({ value: t.value, label: `${t.icon} ${t.label}` }))}
        placeholder="Select type"
      />
      
      <Input label="Current Value (LKR)" type="number" step="0.01" value={value} onChange={e => setValue(e.target.value)} placeholder="0.00" required />
      
      <Input label="Institution (optional)" value={institution} onChange={e => setInstitution(e.target.value)} placeholder="e.g., Bank name, Broker, Property address" />
      
      <Input label="Notes (optional)" value={note} onChange={e => setNote(e.target.value)} placeholder="Additional details" />
      
      <div className="flex gap-3 pt-4 border-t border-surface-100">
        <Button type="button" variant="secondary" onClick={onClose} className="flex-1">Cancel</Button>
        <Button type="submit" variant="primary" className="flex-1" disabled={!name.trim() || !value}>
          {isEditing ? "Save Changes" : "Add Asset"}
        </Button>
      </div>
    </form>
  );
}
